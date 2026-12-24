import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import { db } from './firebase';
import type { Sex, Species } from './pets';
import type { Watched } from './use-watched';

/** NOT-01: mascota que se perdió en la zona de la persona. La guarda el servidor al avisar. */
export type NearAlert = {
  postId: string;
  ownerId: string;
  petName: string;
  species: Species;
  sex: Sex | null;
  breed: string;
  color: string;
  photoPath: string;
  /** En metros, desde la zona de la persona. */
  distance: number;
  createdAt: Date;
  openedAt: Date | null;
  /** Cuándo volvió a casa. */
  homeAt: Date | null;
};

const MAX_ALERTS = 50;

export const watchNearAlerts = (uid: string, onChange: (state: Watched<NearAlert[]>) => void) =>
  onSnapshot(
    query(collection(db, 'users', uid, 'nearby'), orderBy('createdAt', 'desc'), limit(MAX_ALERTS)),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya avisos.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else {
        const alerts = snapshot.docs.map((item) => {
          const data = item.data({ serverTimestamps: 'estimate' });
          return {
            ...(data as NearAlert),
            createdAt: data.createdAt.toDate(),
            openedAt: data.openedAt?.toDate() ?? null,
            homeAt: data.homeAt?.toDate() ?? null,
          };
        });
        onChange({ data: alerts, failed: false });
      }
    },
    () => onChange({ failed: true }),
  );

/** Marca el aviso como visto. Si falla, se intenta la próxima vez que se abra. */
export const markNearAlert = (uid: string, postId: string) =>
  updateDoc(doc(db, 'users', uid, 'nearby', postId), { openedAt: serverTimestamp() }).catch(
    () => {},
  );
