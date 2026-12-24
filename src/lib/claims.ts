import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { countToday } from './daily-limit';
import { db } from './firebase';
import { requireNetwork } from './network';
import {
  authorizePhone,
  readContact,
  withdrawShare,
  type Contact,
  type SharedPhone,
} from './phone-share';
import { deletePhoto, storePhoto, type PhotoDraft } from './photos';
import type { Post } from './posts';
import { UserError, withDeadline } from './saving';
import type { Watched } from './use-watched';

export type Answer = 'aceptado' | 'rechazado';

/**
 * CON-06: reclamo de quien dice ser la familia de una mascota encontrada. Solo lo ven esa persona y
 * quien la cuida. El teléfono de quien reclama va aparte: se lee con `useClaimantContact`.
 */
export type Claim = {
  id: string;
  postId: string;
  /** Quien cuida a la mascota y la publicó. */
  keeperId: string;
  claimantId: string;
  /** Vacío si la persona no ha puesto su nombre. */
  claimantName: string;
  /** Seña con la que dice probar que es suya. */
  sign: string;
  photoPath: string | null;
  createdAt: Date;
  openedAt: Date | null;
  answer: Answer | null;
  answeredAt: Date | null;
  /** Última vez que quien reclamó miró la respuesta. */
  claimantSeenAt: Date | null;
  /** Vacío hasta que quien la cuida comparta su número. */
  keeperName: string;
  keeperContact: Contact | null;
};

export type NewClaim = {
  claimantName: string;
  sign: string;
  photo: PhotoDraft;
  contact: SharedPhone | null;
};

/** SEG-08: ya se enviaron los 5 reclamos del día. */
export class ClaimLimitError extends Error {}

export const MAX_CLAIMS = 5;

export const getClaimId = (postId: string, claimantId: string) => `${postId}_${claimantId}`;
const getClaimRef = (id: string) => doc(db, 'claims', id);
const getContactRef = (id: string) => doc(db, 'claims', id, 'private', 'contact');
const getLimitRef = (uid: string) => doc(db, 'users', uid, 'limits', 'claims');

function readClaim(id: string, data: DocumentData): Claim {
  return {
    ...(data as Claim),
    id,
    createdAt: data.createdAt.toDate(),
    openedAt: data.openedAt?.toDate() ?? null,
    answeredAt: data.answeredAt?.toDate() ?? null,
    claimantSeenAt: data.claimantSeenAt?.toDate() ?? null,
    keeperContact: readContact(data.keeperContact),
  };
}

/** Reclamos que la persona recibió (`keeperId`) o envió (`claimantId`), en vivo. */
export const watchClaims = (
  role: 'keeperId' | 'claimantId',
  uid: string,
  onChange: (state: Watched<Claim[]>) => void,
) =>
  onSnapshot(
    query(collection(db, 'claims'), where(role, '==', uid)),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya reclamos.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else {
        const claims = snapshot.docs.map((item) =>
          readClaim(item.id, item.data({ serverTimestamps: 'estimate' })),
        );
        claims.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        onChange({ data: claims, failed: false });
      }
    },
    () => onChange({ failed: true }),
  );

/**
 * PRI-02: teléfono de quien reclama, o `null` si no lo compartió. Quien cuida a la mascota solo puede
 * leerlo si aceptó el reclamo: mientras tanto, `enabled` debe ser falso.
 */
export function useClaimantContact(id: string, enabled: boolean): Contact | null {
  const [saved, setSaved] = useState<{ id: string; contact: Contact | null } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      getContactRef(id),
      (snapshot) => {
        const data = snapshot.data({ serverTimestamps: 'estimate' });
        setSaved({ id, contact: readContact(data ?? null) });
      },
      () => setSaved(null),
    );
  }, [id, enabled]);
  return enabled && saved?.id === id ? saved.contact : null;
}

/** Retira el teléfono que la persona dejó al reclamar, si lo dejó. */
export async function withdrawClaimantPhoneIfAny(claim: Claim) {
  await requireNetwork();
  const snapshot = await withDeadline(getDoc(getContactRef(claim.id)));
  const contact = readContact(snapshot.data() ?? null);
  if (contact) await withdrawClaimantPhone(claim, contact);
}

/** Evita llenar el formulario en vano. Quien decide es el servidor. */
export async function isClaimLimitReached(uid: string) {
  try {
    return countToday((await getDoc(getLimitRef(uid))).data()) >= MAX_CLAIMS;
  } catch {
    return false;
  }
}

/**
 * Reclama una mascota encontrada. Se puede repetir: hay un solo reclamo por persona y publicación.
 * `onUploaded` recibe la foto que ya subió, para no enviarla otra vez si algo falla después.
 */
export async function sendClaim(
  claimantId: string,
  post: Pick<Post, 'id' | 'ownerId'>,
  { photo, contact, ...content }: NewClaim,
  onUploaded: (path: string) => void,
) {
  await requireNetwork();
  if (await isClaimLimitReached(claimantId)) throw new ClaimLimitError();
  const photoPath = await storePhoto(`claims/${post.ownerId}/${claimantId}/${post.id}`, photo);
  if (photoPath) onUploaded(photoPath);

  const claimId = getClaimId(post.id, claimantId);
  const save = runTransaction(db, async (transaction) => {
    const [current, limit, saved] = [
      await transaction.get(doc(db, 'posts', post.id)),
      await transaction.get(getLimitRef(claimantId)),
      await transaction.get(getClaimRef(claimId)),
    ];
    if (saved.exists()) return;
    if (!current.exists()) throw new UserError('Este reporte ya no existe.');
    if (current.data().status !== 'encontrada') {
      throw new UserError('Esta mascota ya está con su familia.');
    }
    const count = countToday(limit.data());
    if (count >= MAX_CLAIMS) throw new ClaimLimitError();
    transaction.set(getLimitRef(claimantId), {
      postId: post.id,
      last: serverTimestamp(),
      count: count + 1,
    });
    transaction.set(getClaimRef(claimId), {
      ...content,
      postId: post.id,
      keeperId: post.ownerId,
      claimantId,
      photoPath,
      createdAt: serverTimestamp(),
      openedAt: null,
      answer: null,
      answeredAt: null,
      claimantSeenAt: null,
      keeperName: '',
      keeperContact: null,
    });
    if (contact) {
      const sides = { from: claimantId, to: post.ownerId, noticeId: claimId };
      transaction.set(getContactRef(claimId), authorizePhone(transaction, contact, sides));
    }
  });
  await withDeadline(save);
}

/** Quien cuida a la mascota acepta o rechaza. Al cambiar la respuesta, su teléfono deja de verse. */
export async function answerClaim(claim: Claim, answer: Answer) {
  await requireNetwork();
  const batch = writeBatch(db);
  batch.update(getClaimRef(claim.id), {
    answer,
    answeredAt: serverTimestamp(),
    keeperName: '',
    keeperContact: null,
  });
  if (claim.keeperContact) withdrawShare(batch, claim.keeperId, claim.keeperContact);
  await withDeadline(batch.commit());
}

/** Quien cuida a la mascota comparte su teléfono con la persona que aceptó. */
export async function shareKeeperPhone(claim: Claim, phone: SharedPhone, keeperName: string) {
  await requireNetwork();
  const batch = writeBatch(db);
  const sides = { from: claim.keeperId, to: claim.claimantId, noticeId: claim.id };
  batch.update(getClaimRef(claim.id), {
    keeperName,
    keeperContact: authorizePhone(batch, phone, sides),
  });
  await withDeadline(batch.commit());
}

/** PRI-02: retira el permiso. El número deja de verse y queda anotado cuándo se retiró. */
export async function withdrawKeeperPhone(claim: Claim) {
  if (!claim.keeperContact) return;
  await requireNetwork();
  const batch = writeBatch(db);
  batch.update(getClaimRef(claim.id), { keeperName: '', keeperContact: null });
  withdrawShare(batch, claim.keeperId, claim.keeperContact);
  await withDeadline(batch.commit());
}

/** Quien reclamó agrega su teléfono después. Quien la cuida lo ve solo si aceptó. */
export async function shareClaimantPhone(claim: Claim, phone: SharedPhone) {
  await requireNetwork();
  const batch = writeBatch(db);
  const sides = { from: claim.claimantId, to: claim.keeperId, noticeId: claim.id };
  batch.set(getContactRef(claim.id), authorizePhone(batch, phone, sides));
  await withDeadline(batch.commit());
}

export async function withdrawClaimantPhone(claim: Claim, contact: Contact) {
  await requireNetwork();
  const batch = writeBatch(db);
  batch.delete(getContactRef(claim.id));
  withdrawShare(batch, claim.claimantId, contact);
  await withDeadline(batch.commit());
}

/** Quien reclamó retira su reclamo, con la foto y el teléfono. Uno rechazado no se puede retirar. */
export async function deleteClaim(claim: Claim, contact: Contact | null) {
  await requireNetwork();
  const batch = writeBatch(db);
  batch.delete(getClaimRef(claim.id));
  if (contact) {
    batch.delete(getContactRef(claim.id));
    withdrawShare(batch, claim.claimantId, contact);
  }
  await withDeadline(batch.commit());
  deletePhoto(claim.photoPath);
}

/** Marca un reclamo como visto. Si falla, se intenta la próxima vez que se abra. */
export const markClaim = (claim: Claim, field: 'openedAt' | 'claimantSeenAt') =>
  updateDoc(getClaimRef(claim.id), { [field]: serverTimestamp() }).catch(() => {});
