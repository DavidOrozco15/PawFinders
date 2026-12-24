import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';

import { countToday } from './daily-limit';
import { db } from './firebase';
import { requireNetwork } from './network';
import { UserError, withDeadline } from './saving';
import type { Watched } from './use-watched';

export const complaintKinds = [
  { value: 'queja', label: 'Queja' },
  { value: 'problema', label: 'Algo no funciona' },
  { value: 'sugerencia', label: 'Sugerencia' },
  { value: 'datos', label: 'Mis datos personales' },
  { value: 'apelacion', label: 'Revisar una decisión' },
] as const;

export type ComplaintKind = (typeof complaintKinds)[number]['value'];

/** PER-05: mensaje de "Escríbenos". Solo lo ven quien lo envió y el dueño de la app, en su panel web. */
export type Complaint = {
  id: string;
  kind: ComplaintKind;
  text: string;
  createdAt: Date;
  /** Vacía mientras no haya respuesta. */
  reply: string;
  /** Hay una respuesta que la persona no ha visto. */
  unread: boolean;
  repliedAt: Date | null;
};

export type NewComplaint = Pick<Complaint, 'id' | 'kind' | 'text'>;

const MAX_COMPLAINTS = 5;
const MIN_TEXT = 10;
/** El mismo máximo está en `firebase/firestore.rules`. */
export const MAX_COMPLAINT_TEXT = 1000;

export const getComplaintTextError = (value: string): string | null =>
  value.trim().length < MIN_TEXT ? `Cuéntanos un poco más, mínimo ${MIN_TEXT} letras` : null;

export const createComplaintId = () => doc(collection(db, 'complaints')).id;

const readComplaint = (id: string, data: DocumentData): Complaint => ({
  id,
  kind: data.kind,
  text: data.text,
  createdAt: data.createdAt.toDate(),
  reply: data.reply ?? '',
  unread: Boolean(data.reply && !(data.seenAt >= data.repliedAt)),
  repliedAt: data.repliedAt?.toDate() ?? null,
});

/** Marca la respuesta como leída. Si falla, se intenta la próxima vez que se abra. */
export const markReply = (id: string) =>
  updateDoc(doc(db, 'complaints', id), { seenAt: serverTimestamp() }).catch(() => {});

/** Mensajes que envió la persona, en vivo, del más reciente al más antiguo. */
export const watchComplaints = (uid: string, onChange: (state: Watched<Complaint[]>) => void) =>
  onSnapshot(
    query(collection(db, 'complaints'), where('uid', '==', uid)),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya mensajes.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else {
        const complaints = snapshot.docs.map((item) =>
          readComplaint(item.id, item.data({ serverTimestamps: 'estimate' })),
        );
        complaints.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        onChange({ data: complaints, failed: false });
      }
    },
    () => onChange({ failed: true }),
  );

/** Envía un mensaje. Se puede repetir con el mismo `id` sin duplicarlo. */
export async function sendComplaint(uid: string, { id, kind, text }: NewComplaint) {
  await requireNetwork();
  const complaintRef = doc(db, 'complaints', id);
  const limitRef = doc(db, 'users', uid, 'limits', 'complaints');
  const save = runTransaction(db, async (transaction) => {
    const limit = await transaction.get(limitRef);
    const saved = await transaction.get(complaintRef);
    if (saved.exists()) return;
    const count = countToday(limit.data());
    if (count >= MAX_COMPLAINTS) {
      throw new UserError(`Puedes enviar ${MAX_COMPLAINTS} mensajes al día. Escríbenos mañana.`);
    }
    transaction.set(limitRef, { complaintId: id, last: serverTimestamp(), count: count + 1 });
    transaction.set(complaintRef, { uid, kind, text: text.trim(), createdAt: serverTimestamp() });
  });
  await withDeadline(save);
}
