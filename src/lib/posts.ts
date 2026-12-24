import {
  collection,
  doc,
  getDoc,
  GeoPoint,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { useCallback } from 'react';

import { getErrorCode } from './auth-errors';
import { db } from './firebase';
import type { Coords } from './location';
import type { Sex, Species } from './pets';
import { getPhotoUrl, storePhoto, type PhotoDraft } from './photos';
import { withDeadline } from './saving';
import { isSameDay } from './time-text';
import { useWatched, type Watched } from './use-watched';

export type Behavior = 'mansa' | 'asustadiza' | 'no-perseguir';

/** PUB-02. Los textos vacíos y los `null` son datos que la persona no dio. */
type PostData = {
  /** Ficha de la que salió, o `null` si la mascota no tiene. */
  petId: string | null;
  name: string;
  species: Species;
  breed: string;
  color: string;
  sex: Sex | null;
  location: Coords;
  /** Barrio o punto de referencia. */
  place: string;
  lostAt: Date;
  description: string;
  behavior: Behavior | null;
};

export type Post = PostData & {
  id: string;
  ownerId: string;
  status: 'perdida';
  photoPath: string;
};

export type NewPost = PostData & { id: string; photo: PhotoDraft };

/** SEG-08: ya se hicieron las 2 publicaciones del día. */
export class PostLimitError extends Error {}

const getPostRef = (id: string) => doc(db, 'posts', id);
const getLimitRef = (uid: string) => doc(db, 'users', uid, 'limits', 'posts');

export const createPostId = () => doc(collection(db, 'posts')).id;

function readPost(id: string, data: DocumentData): Post {
  const { location, lostAt, ...rest } = data;
  return {
    ...(rest as Omit<Post, 'id' | 'location' | 'lostAt'>),
    id,
    location: { latitude: location.latitude, longitude: location.longitude },
    lostAt: lostAt.toDate(),
  };
}

/** Publicaciones propias que siguen activas. */
function watchMyPosts(uid: string, onChange: (state: Watched<Post[]>) => void) {
  return onSnapshot(
    query(collection(db, 'posts'), where('ownerId', '==', uid), where('status', '==', 'perdida')),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya publicaciones.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else onChange({ data: snapshot.docs.map((d) => readPost(d.id, d.data())), failed: false });
    },
    () => onChange({ failed: true }),
  );
}

export const useMyPosts = () => useWatched(watchMyPosts);

/** `data` es `null` si la publicación no existe. */
export function usePost(id: string): Watched<Post | null> {
  const watchPost = useCallback(
    (_: string, onChange: (state: Watched<Post | null>) => void) =>
      onSnapshot(
        getPostRef(id),
        { includeMetadataChanges: true },
        (snapshot) => {
          const data = snapshot.data();
          if (data) onChange({ data: readPost(id, data), failed: false });
          else if (snapshot.metadata.fromCache) onChange({ failed: true });
          else onChange({ data: null, failed: false });
        },
        () => onChange({ failed: true }),
      ),
    [id],
  );
  return useWatched(watchPost);
}

/** La publicación lleva su propia copia: la foto de la ficha solo la puede ver su dueño. */
async function storePostPhoto(uid: string, { id, photo }: NewPost) {
  const uri = photo.uri ?? (await getPhotoUrl(photo.path ?? ''));
  return (await storePhoto(`posts/${uid}/${id}`, { path: null, uri })) ?? '';
}

/**
 * Publica el reporte. Se puede repetir con el mismo `id`: si un intento anterior alcanzó a
 * guardarse, no lo duplica. `uploaded` es la foto que ya subió ese intento.
 */
export async function publishPost(
  uid: string,
  post: NewPost,
  uploaded: string | null,
  onUploaded: (path: string) => void,
) {
  const [saved, limit] = await withDeadline(
    Promise.all([getDoc(getPostRef(post.id)), getDoc(getLimitRef(uid))]),
  );
  if (saved.exists()) return;
  const previous: Timestamp | null = limit.data()?.previous ?? null;
  // Evita subir la foto en vano. Quien decide es el servidor, en `firebase/firestore.rules`.
  if (previous && isSameDay(previous.toDate(), new Date())) throw new PostLimitError();

  const photoPath = uploaded ?? (await storePostPhoto(uid, post));
  onUploaded(photoPath);

  const { id, photo: _photo, location, lostAt, ...data } = post;
  const save = runTransaction(db, async (transaction) => {
    const [current, count] = [
      await transaction.get(getPostRef(id)),
      await transaction.get(getLimitRef(uid)),
    ];
    if (current.exists()) return;
    transaction.set(getLimitRef(uid), {
      postId: id,
      last: serverTimestamp(),
      previous: count.data()?.last ?? null,
    });
    transaction.set(getPostRef(id), {
      ...data,
      ownerId: uid,
      status: 'perdida',
      photoPath,
      location: new GeoPoint(location.latitude, location.longitude),
      lostAt: Timestamp.fromDate(lostAt),
      createdAt: serverTimestamp(),
    });
  });
  try {
    await withDeadline(save);
  } catch (error) {
    // Con el reloj del teléfono mal, solo el servidor sabe que ya van 2 hoy.
    if (previous && getErrorCode(error) === 'permission-denied') throw new PostLimitError();
    throw error;
  }
}
