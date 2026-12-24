import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  type WriteBatch,
} from 'firebase/firestore';

import { db } from './firebase';
import { requireNetwork } from './network';
import { withDeadline } from './saving';
import type { Watched } from './use-watched';

/** CON-08: persona bloqueada. `label` es cómo la reconoce quien la bloqueó. */
export type Block = { uid: string; label: string; createdAt: Date };

const getBlockRef = (uid: string, blockedId: string) => doc(db, 'users', uid, 'blocks', blockedId);

/** Personas que esta cuenta bloqueó, de la más reciente a la más antigua. */
export const watchBlocks = (uid: string, onChange: (state: Watched<Block[]>) => void) =>
  onSnapshot(
    collection(db, 'users', uid, 'blocks'),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya bloqueado a nadie.
      if (snapshot.empty && snapshot.metadata.fromCache) return onChange({ failed: true });
      const blocks = snapshot.docs.map((item) => {
        const data = item.data({ serverTimestamps: 'estimate' });
        return { uid: item.id, label: data.label, createdAt: data.createdAt.toDate() };
      });
      blocks.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onChange({ data: blocks, failed: false });
    },
    () => onChange({ failed: true }),
  );

export const addBlock = (batch: WriteBatch, uid: string, blockedId: string, label: string) =>
  batch.set(getBlockRef(uid, blockedId), { label, createdAt: serverTimestamp() });

export async function unblock(uid: string, blockedId: string) {
  await requireNetwork();
  await withDeadline(deleteDoc(getBlockRef(uid, blockedId)));
}
