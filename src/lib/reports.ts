import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';

import { addBlock } from './blocked-people';
import { db } from './firebase';
import { requireNetwork } from './network';
import { withDeadline } from './saving';

export const reportReasons = [
  { value: 'falso', label: 'Es un reporte falso' },
  { value: 'dinero', label: 'Pide dinero para devolverla' },
  { value: 'acoso', label: 'Me acosa o me amenaza' },
  { value: 'maltrato', label: 'Muestra maltrato animal' },
  { value: 'otra', label: 'Otra cosa' },
] as const;

export type ReportReason = (typeof reportReasons)[number]['value'];

/** Qué se reporta. `personId` es de quién es. */
export type ReportTarget = {
  kind: 'publicacion' | 'aviso' | 'pista' | 'reclamo';
  id: string;
  personId: string;
};

/**
 * CON-08: guarda el reporte y, si la persona quiere, el bloqueo, los dos juntos. Se puede repetir: hay
 * un solo reporte por persona y cosa reportada. `block` es cómo reconocerá a quien bloquea.
 */
export async function sendReport(
  uid: string,
  { kind, id, personId }: ReportTarget,
  reason: ReportReason,
  block: string | null,
) {
  await requireNetwork();
  const batch = writeBatch(db);
  batch.set(doc(db, 'reports', `${uid}_${kind}_${id}`), {
    kind,
    targetId: id,
    reporterId: uid,
    reportedId: personId,
    reason,
    createdAt: serverTimestamp(),
  });
  if (block) addBlock(batch, uid, personId, block);
  await withDeadline(batch.commit());
}
