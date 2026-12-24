import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  GeoPoint,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';

import { countToday } from './daily-limit';
import { db } from './firebase';
import type { Coords } from './location';
import { requireNetwork } from './network';
import type { Post } from './posts';
import { UserError, withDeadline } from './saving';
import type { Watched } from './use-watched';

/** Hacia dónde iba la mascota. */
export type Direction = 'quieta' | 'norte' | 'sur' | 'oriente' | 'occidente';

/** CON-02: pista de quien vio a la mascota. No lleva su nombre. Solo la ven esa persona y el dueño. */
export type Sighting = {
  id: string;
  postId: string;
  petName: string;
  ownerId: string;
  spotterId: string;
  location: Coords;
  place: string;
  seenAt: Date;
  /** `null` si la persona no lo sabe. */
  direction: Direction | null;
  note: string;
  createdAt: Date;
  /** Cuándo la vio el dueño. */
  openedAt: Date | null;
};

export type NewSighting = Pick<
  Sighting,
  'id' | 'location' | 'place' | 'seenAt' | 'direction' | 'note'
>;

/** SEG-08: ya se enviaron las 10 pistas del día. */
export class SightingLimitError extends Error {}

export const MAX_SIGHTINGS = 10;

const getSightingRef = (id: string) => doc(db, 'sightings', id);
const getLimitRef = (uid: string) => doc(db, 'users', uid, 'limits', 'sightings');

export const createSightingId = () => doc(collection(db, 'sightings')).id;

function readSighting(id: string, data: DocumentData): Sighting {
  return {
    ...(data as Sighting),
    id,
    location: { latitude: data.location.latitude, longitude: data.location.longitude },
    seenAt: data.seenAt.toDate(),
    createdAt: data.createdAt.toDate(),
    openedAt: data.openedAt?.toDate() ?? null,
  };
}

/** Pistas que la persona recibió (`ownerId`) o envió (`spotterId`), en vivo. */
export const watchSightings = (
  role: 'ownerId' | 'spotterId',
  uid: string,
  onChange: (state: Watched<Sighting[]>) => void,
) =>
  onSnapshot(
    query(collection(db, 'sightings'), where(role, '==', uid)),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya pistas.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else {
        const sightings = snapshot.docs.map((item) =>
          readSighting(item.id, item.data({ serverTimestamps: 'estimate' })),
        );
        sightings.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        onChange({ data: sightings, failed: false });
      }
    },
    () => onChange({ failed: true }),
  );

/** Evita llenar el formulario en vano. Quien decide es el servidor. */
export async function isSightingLimitReached(uid: string) {
  try {
    return countToday((await getDoc(getLimitRef(uid))).data()) >= MAX_SIGHTINGS;
  } catch {
    return false;
  }
}

/** CON-02: envía una pista. Se puede repetir con el mismo `id` sin duplicarla. */
export async function sendSighting(
  spotterId: string,
  post: Pick<Post, 'id' | 'ownerId'>,
  { id, location, seenAt, ...content }: NewSighting,
) {
  await requireNetwork();
  const save = runTransaction(db, async (transaction) => {
    const [current, limit, saved] = [
      await transaction.get(doc(db, 'posts', post.id)),
      await transaction.get(getLimitRef(spotterId)),
      await transaction.get(getSightingRef(id)),
    ];
    if (saved.exists()) return;
    if (!current.exists()) throw new UserError('Este reporte ya no existe.');
    if (current.data().status !== 'perdida') {
      throw new UserError('Su familia ya cerró este reporte.');
    }
    const count = countToday(limit.data());
    if (count >= MAX_SIGHTINGS) throw new SightingLimitError();
    transaction.set(getLimitRef(spotterId), {
      sightingId: id,
      last: serverTimestamp(),
      count: count + 1,
    });
    transaction.set(getSightingRef(id), {
      ...content,
      postId: post.id,
      petName: current.data().name,
      ownerId: post.ownerId,
      spotterId,
      location: new GeoPoint(location.latitude, location.longitude),
      seenAt: Timestamp.fromDate(seenAt),
      createdAt: serverTimestamp(),
      openedAt: null,
    });
  });
  await withDeadline(save);
}

/** La elimina quien la envió, si se equivocó, o el dueño, si no le sirve. */
export async function deleteSighting(id: string) {
  await requireNetwork();
  await withDeadline(deleteDoc(getSightingRef(id)));
}

/** Marca una pista como vista. Si falla, se intenta la próxima vez que se abra el recorrido. */
export const markSighting = (id: string) =>
  updateDoc(getSightingRef(id), { openedAt: serverTimestamp() }).catch(() => {});
