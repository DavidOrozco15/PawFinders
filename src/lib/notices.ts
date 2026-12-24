import {
  collection,
  doc,
  getDoc,
  GeoPoint,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Transaction,
  type WriteBatch,
} from 'firebase/firestore';

import { db } from './firebase';
import type { Coords } from './location';
import { requireNetwork } from './network';
import { deletePhoto, storePhoto, type PhotoDraft } from './photos';
import type { Post } from './posts';
import { UserError, withDeadline } from './saving';
import type { Watched } from './use-watched';

/** Teléfono que alguien compartió. `shareId` es la autorización que dio. */
export type Contact = { phone: string; shareId: string; sharedAt: Date };

/** CON-03: aviso de quien tiene a la mascota. Solo lo ven esa persona y el dueño. */
export type Notice = {
  id: string;
  postId: string;
  petName: string;
  ownerId: string;
  finderId: string;
  /** Vacío si la persona no ha puesto su nombre. */
  finderName: string;
  photoPath: string | null;
  location: Coords;
  place: string;
  note: string;
  createdAt: Date;
  finderContact: Contact | null;
  /** Última vez que quien avisó miró la respuesta. */
  finderSeenAt: Date | null;
  /** Vacío hasta que el dueño comparta su número. */
  ownerName: string;
  ownerContact: Contact | null;
  openedAt: Date | null;
  thankedAt: Date | null;
};

export type NewNotice = {
  finderName: string;
  photo: PhotoDraft;
  location: Coords;
  place: string;
  note: string;
  /** Teléfono y el texto con el que la persona autorizó compartirlo. */
  contact: SharedPhone | null;
};

export type SharedPhone = { phone: string; text: string };

/** SEG-08: ya se enviaron los 5 avisos del día. */
export class NoticeLimitError extends Error {}

export const MAX_NOTICES = 5;
/** Sube si cambian los textos con los que se comparte un teléfono. */
const SHARE_VERSION = 1;

export const getNoticeId = (postId: string, finderId: string) => `${postId}_${finderId}`;
const getNoticeRef = (id: string) => doc(db, 'notices', id);
const getLimitRef = (uid: string) => doc(db, 'users', uid, 'limits', 'notices');
const getShareRef = (uid: string, id: string) => doc(db, 'users', uid, 'phoneShares', id);

const readContact = (contact: DocumentData | null): Contact | null =>
  contact && {
    phone: contact.phone,
    shareId: contact.shareId,
    sharedAt: contact.sharedAt.toDate(),
  };

function readNotice(id: string, data: DocumentData): Notice {
  return {
    ...(data as Notice),
    id,
    location: { latitude: data.location.latitude, longitude: data.location.longitude },
    createdAt: data.createdAt.toDate(),
    finderContact: readContact(data.finderContact),
    finderSeenAt: data.finderSeenAt?.toDate() ?? null,
    ownerContact: readContact(data.ownerContact),
    openedAt: data.openedAt?.toDate() ?? null,
    thankedAt: data.thankedAt?.toDate() ?? null,
  };
}

/** CON-04: avisos que la persona recibió (`ownerId`) o envió (`finderId`), en vivo. */
export const watchNotices = (
  role: 'ownerId' | 'finderId',
  uid: string,
  onChange: (state: Watched<Notice[]>) => void,
) =>
  onSnapshot(
    query(collection(db, 'notices'), where(role, '==', uid)),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya avisos.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else {
        const notices = snapshot.docs.map((item) =>
          readNotice(item.id, item.data({ serverTimestamps: 'estimate' })),
        );
        notices.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        onChange({ data: notices, failed: false });
      }
    },
    () => onChange({ failed: true }),
  );

/** El día cambia a la medianoche de Colombia, igual que en las reglas. */
const getDay = (time: number) => new Date(time - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);

const countToday = (limit: DocumentData | undefined): number =>
  limit && getDay(limit.last.toMillis()) === getDay(Date.now()) ? limit.count : 0;

/** Evita llenar el formulario en vano. Quien decide es el servidor. */
export async function isNoticeLimitReached(uid: string) {
  try {
    return countToday((await getDoc(getLimitRef(uid))).data()) >= MAX_NOTICES;
  } catch {
    return false;
  }
}

/** PRI-02: guarda la autorización y devuelve lo que se anota en el aviso. */
function authorize(
  writer: Transaction | WriteBatch,
  { phone, text }: SharedPhone,
  { from, to, noticeId }: { from: string; to: string; noticeId: string },
) {
  const share = doc(collection(db, 'users', from, 'phoneShares'));
  const data = {
    noticeId,
    withUid: to,
    version: SHARE_VERSION,
    text,
    acceptedAt: serverTimestamp(),
    withdrawnAt: null,
  };
  // Los dos tipos tienen el mismo `set`, pero TypeScript no los une.
  (writer as WriteBatch).set(share, data);
  return { phone, shareId: share.id, sharedAt: serverTimestamp() };
}

/**
 * CON-03: avisa al dueño. Se puede repetir: hay un solo aviso por persona y publicación.
 * `onUploaded` recibe la foto que ya subió, para no enviarla otra vez si algo falla después.
 */
export async function sendNotice(
  finderId: string,
  post: Pick<Post, 'id' | 'ownerId'>,
  { photo, location, contact, ...content }: NewNotice,
  onUploaded: (path: string) => void,
) {
  await requireNetwork();
  if (await isNoticeLimitReached(finderId)) throw new NoticeLimitError();
  const photoPath = await storePhoto(`notices/${post.ownerId}/${finderId}/${post.id}`, photo);
  if (photoPath) onUploaded(photoPath);

  const noticeId = getNoticeId(post.id, finderId);
  let count = 0;
  const save = runTransaction(db, async (transaction) => {
    const [current, limit, saved] = [
      await transaction.get(doc(db, 'posts', post.id)),
      await transaction.get(getLimitRef(finderId)),
      await transaction.get(getNoticeRef(noticeId)),
    ];
    if (saved.exists()) return;
    if (!current.exists()) throw new UserError('Este reporte ya no existe.');
    if (current.data().status !== 'perdida') {
      throw new UserError('Su familia ya cerró este reporte.');
    }
    count = countToday(limit.data());
    if (count >= MAX_NOTICES) throw new NoticeLimitError();
    transaction.set(getLimitRef(finderId), {
      postId: post.id,
      last: serverTimestamp(),
      count: count + 1,
    });
    transaction.set(getNoticeRef(noticeId), {
      ...content,
      postId: post.id,
      petName: current.data().name,
      ownerId: post.ownerId,
      finderId,
      photoPath,
      location: new GeoPoint(location.latitude, location.longitude),
      createdAt: serverTimestamp(),
      finderContact:
        contact && authorize(transaction, contact, { from: finderId, to: post.ownerId, noticeId }),
      finderSeenAt: null,
      ownerName: '',
      ownerContact: null,
      openedAt: null,
      thankedAt: null,
    });
  });
  await withDeadline(save);
}

type Side = 'finder' | 'owner';

const getSides = ({ finderId, ownerId }: Notice, side: Side) =>
  side === 'finder' ? { from: finderId, to: ownerId } : { from: ownerId, to: finderId };

/** CON-05: comparte el teléfono de una de las dos personas, solo con la otra. */
export async function sharePhone(
  notice: Notice,
  side: Side,
  phone: SharedPhone,
  /** Nombre del dueño. El de quien avisó ya va en el aviso. */
  name: string,
) {
  await requireNetwork();
  const batch = writeBatch(db);
  const contact = authorize(batch, phone, { ...getSides(notice, side), noticeId: notice.id });
  batch.update(
    getNoticeRef(notice.id),
    side === 'finder' ? { finderContact: contact } : { ownerContact: contact, ownerName: name },
  );
  await withDeadline(batch.commit());
}

/** PRI-02: retira el permiso. El número deja de verse y queda anotado cuándo se retiró. */
export async function withdrawPhone(notice: Notice, side: Side) {
  const contact = side === 'finder' ? notice.finderContact : notice.ownerContact;
  if (!contact) return;
  await requireNetwork();
  const batch = writeBatch(db);
  batch.update(
    getNoticeRef(notice.id),
    side === 'finder' ? { finderContact: null } : { ownerContact: null, ownerName: '' },
  );
  batch.update(getShareRef(getSides(notice, side).from, contact.shareId), {
    withdrawnAt: serverTimestamp(),
  });
  await withDeadline(batch.commit());
}

/** Quien avisó retira su aviso, con la foto, el lugar y los teléfonos. */
export async function deleteNotice(notice: Notice) {
  await requireNetwork();
  const batch = writeBatch(db);
  batch.delete(getNoticeRef(notice.id));
  if (notice.finderContact) {
    batch.update(getShareRef(notice.finderId, notice.finderContact.shareId), {
      withdrawnAt: serverTimestamp(),
    });
  }
  await withDeadline(batch.commit());
  deletePhoto(notice.photoPath);
}

/** Marca un aviso como visto. Si falla, se intenta la próxima vez que se abra. */
export const markNotice = (notice: Notice, field: 'openedAt' | 'finderSeenAt') =>
  updateDoc(getNoticeRef(notice.id), { [field]: serverTimestamp() }).catch(() => {});

/** Agradece a quienes avisaron. */
export async function thankFinders(notices: Notice[]) {
  await requireNetwork();
  const batch = writeBatch(db);
  for (const notice of notices) {
    batch.update(getNoticeRef(notice.id), { thankedAt: serverTimestamp() });
  }
  await withDeadline(batch.commit());
}
