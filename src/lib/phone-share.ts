import {
  collection,
  doc,
  serverTimestamp,
  type DocumentData,
  type Transaction,
  type WriteBatch,
} from 'firebase/firestore';

import { db } from './firebase';

/** Teléfono que alguien compartió. `shareId` es la autorización que dio. */
export type Contact = { phone: string; shareId: string; sharedAt: Date };

/** Teléfono y el texto con el que la persona autorizó compartirlo. */
export type SharedPhone = { phone: string; text: string };

/** Sube si cambian los textos con los que se comparte un teléfono. */
const SHARE_VERSION = 2;

export const readContact = (contact: DocumentData | null): Contact | null =>
  contact && {
    phone: contact.phone,
    shareId: contact.shareId,
    sharedAt: contact.sharedAt.toDate(),
  };

/** PRI-02: guarda la autorización y devuelve lo que se anota en el aviso o en el reclamo. */
export function authorizePhone(
  writer: Transaction | WriteBatch,
  { phone, text }: SharedPhone,
  /** `noticeId` es el aviso o el reclamo donde se comparte. */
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

/** PRI-02: anota cuándo se retiró el permiso. */
export const withdrawShare = (batch: WriteBatch, uid: string, { shareId }: Contact) =>
  batch.update(doc(db, 'users', uid, 'phoneShares', shareId), { withdrawnAt: serverTimestamp() });
