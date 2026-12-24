import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';

import { db } from './firebase';
import { requireNetwork } from './network';
import type { Sex, Species } from './pets';
import { withDeadline } from './saving';
import type { Watched } from './use-watched';

/**
 * PUB-08: mascota encontrada que se parece a una perdida de la persona. La guarda el servidor, que copia
 * los datos de la encontrada y los mantiene al día.
 */
export type Match = {
  id: string;
  lostId: string;
  foundId: string;
  foundOwnerId: string;
  /** Nombre de la perdida. */
  petName: string;
  species: Species;
  sex: Sex | null;
  breed: string;
  color: string;
  photoPath: string;
  place: string;
  foundAt: Date;
  /** En metros, desde donde se perdió. */
  distance: number;
  createdAt: Date;
  openedAt: Date | null;
  /** Cuándo dijo la persona que no es su mascota. */
  dismissedAt: Date | null;
};

function readMatch(id: string, { hidden: _hidden, ...data }: DocumentData): Match {
  return {
    ...(data as Match),
    id,
    foundAt: data.foundAt.toDate(),
    createdAt: data.createdAt.toDate(),
    openedAt: data.openedAt?.toDate() ?? null,
    dismissedAt: data.dismissedAt?.toDate() ?? null,
  };
}

export const watchMatches = (uid: string, onChange: (state: Watched<Match[]>) => void) =>
  onSnapshot(
    collection(db, 'users', uid, 'matches'),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya parecidas.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else {
        const matches = snapshot.docs
          .map((item) => ({ id: item.id, data: item.data({ serverTimestamps: 'estimate' }) }))
          // Alguna de las dos cambió y ya no se parecen.
          .filter(({ data }) => !data.hidden)
          .map(({ id, data }) => readMatch(id, data));
        onChange({ data: matches, failed: false });
      }
    },
    () => onChange({ failed: true }),
  );

const getMatchRef = (uid: string, id: string) => doc(db, 'users', uid, 'matches', id);

/** Marca la coincidencia como vista. Si falla, se intenta la próxima vez que se abra. */
export const markMatch = (uid: string, id: string) =>
  updateDoc(getMatchRef(uid, id), { openedAt: serverTimestamp() }).catch(() => {});

/** "No es": la coincidencia deja de contar. Con `false` se deshace. */
export async function dismissMatch(uid: string, id: string, dismissed: boolean) {
  await requireNetwork();
  await withDeadline(
    updateDoc(getMatchRef(uid, id), { dismissedAt: dismissed ? serverTimestamp() : null }),
  );
}
