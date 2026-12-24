import {
  collection,
  doc,
  getDoc,
  getDocs,
  GeoPoint,
  limit as limitTo,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  type DocumentData,
  type Transaction,
} from 'firebase/firestore';
import { useCallback } from 'react';

import { getErrorCode } from './auth-errors';
import { db } from './firebase';
import type { Coords } from './location';
import type { Sex, Species } from './pets';
import { requireNetwork } from './network';
import { deletePhoto, getPhotoUrl, storePhoto, type PhotoDraft } from './photos';
import { UserError, withDeadline } from './saving';
import { isSameDay } from './time-text';
import { useWatched, type Watched } from './use-watched';

export type Behavior = 'mansa' | 'asustadiza' | 'no-perseguir';

/** Cómo volvió a casa: por un aviso, por su cuenta o porque su dueño la encontró. */
export type Return = 'aviso' | 'sola' | 'busqueda';

/** PUB-02. Los textos vacíos y los `null` son datos que la persona no dio. */
export type PostContent = {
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

export type Post = PostContent & {
  id: string;
  ownerId: string;
  /** Ficha de la que salió, o `null` si la mascota no tiene. */
  petId: string | null;
  /** `encontrada`: alguien la cuida y busca a su familia. Se publica desde el módulo 8. */
  status: 'perdida' | 'encontrada' | 'en-casa';
  photoPath: string;
  createdAt: Date;
  /** Cuándo se cerró el caso. */
  closedAt: Date | null;
};

export type NewPost = PostContent & { id: string; petId: string | null; photo: PhotoDraft };

/** SEG-08: ya se hicieron las 2 publicaciones del día. */
export class PostLimitError extends Error {}

const getPostRef = (id: string) => doc(db, 'posts', id);
const getLimitRef = (uid: string) => doc(db, 'users', uid, 'limits', 'posts');

export const createPostId = () => doc(collection(db, 'posts')).id;

function readPost(id: string, data: DocumentData): Post {
  const { location, lostAt, createdAt, closedAt, ...rest } = data;
  return {
    ...(rest as Omit<Post, 'id' | 'location' | 'lostAt' | 'createdAt' | 'closedAt'>),
    id,
    location: { latitude: location.latitude, longitude: location.longitude },
    lostAt: lostAt.toDate(),
    createdAt: createdAt.toDate(),
    closedAt: closedAt?.toDate() ?? null,
  };
}

/** Primero las activas y, en cada grupo, la más reciente. */
export const comparePosts = (a: Post, b: Post) =>
  Number(a.status === 'en-casa') - Number(b.status === 'en-casa') ||
  (b.closedAt ?? b.createdAt).getTime() - (a.closedAt ?? a.createdAt).getTime();

/** Reporte activo de una ficha. */
export const findLostPost = (posts: Post[] | undefined, petId: string) =>
  posts?.find((post) => post.petId === petId && post.status === 'perdida');

/** BUS-01: publicaciones propias, activas y cerradas. */
function watchMyPosts(uid: string, onChange: (state: Watched<Post[]>) => void) {
  return onSnapshot(
    query(collection(db, 'posts'), where('ownerId', '==', uid)),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya publicaciones.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else {
        const posts = snapshot.docs.map((item) => readPost(item.id, item.data()));
        onChange({ data: posts.sort(comparePosts), failed: false });
      }
    },
    () => onChange({ failed: true }),
  );
}

export const useMyPosts = () => useWatched(watchMyPosts);

/** Los más recientes. Con más de estos, el mapa tendrá que pedir solo los de su zona. */
const MAX_ACTIVE = 300;

/**
 * MAP-01 y MAP-07: reportes activos de todos, en vivo. `synced` es falso cuando no vienen del
 * servidor sino de lo que ya tenía el teléfono, así que pueden faltar reportes.
 */
export const watchActivePosts = (
  onChange: (posts: Post[], synced: boolean) => void,
  onError: () => void,
) =>
  onSnapshot(
    query(
      collection(db, 'posts'),
      where('status', 'in', ['perdida', 'encontrada']),
      orderBy('createdAt', 'desc'),
      limitTo(MAX_ACTIVE),
    ),
    { includeMetadataChanges: true },
    (snapshot) =>
      onChange(
        snapshot.docs.map((item) => readPost(item.id, item.data())),
        !snapshot.metadata.fromCache,
      ),
    onError,
  );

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

/**
 * Cambia un reporte propio. Usa una transacción porque sin internet falla en lugar de quedar en
 * espera: así la app nunca dice que no guardó algo que se guarda más tarde.
 */
async function changePost(
  id: string,
  change: (transaction: Transaction, post: Post) => void,
  onMissing: () => void,
) {
  await requireNetwork();
  await withDeadline(
    runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(getPostRef(id));
      const data = snapshot.data();
      if (data) change(transaction, readPost(id, data));
      else onMissing();
    }),
  );
}

const failMissing = () => {
  throw new UserError('Este reporte ya no existe.');
};

/** PUB-06: corrige un reporte activo y borra la foto que ya no se usa. */
export async function updatePost(post: Post, content: PostContent, photo: PhotoDraft) {
  await requireNetwork();
  const { location, lostAt, ...data } = content;
  const photoPath = (await storePhoto(`posts/${post.ownerId}/${post.id}`, photo)) ?? post.photoPath;
  await changePost(
    post.id,
    (transaction, { status }) => {
      if (status === 'en-casa') throw new UserError('Este reporte ya se cerró.');
      transaction.update(getPostRef(post.id), {
        ...data,
        photoPath,
        location: new GeoPoint(location.latitude, location.longitude),
        lostAt: Timestamp.fromDate(lostAt),
        updatedAt: serverTimestamp(),
      });
    },
    failMissing,
  );
  if (photoPath !== post.photoPath) deletePhoto(post.photoPath);
}

/** PUB-07: la mascota ya está en casa. Repetirlo no cambia nada. */
export const closePost = (id: string, returnedBy: Return | null) =>
  changePost(
    id,
    (transaction, { status }) => {
      if (status === 'en-casa') return;
      transaction.update(getPostRef(id), {
        status: 'en-casa',
        returnedBy,
        closedAt: serverTimestamp(),
      });
    },
    failMissing,
  );

/** PUB-06: borra el reporte, su foto y los avisos y pistas que recibió, con sus lugares y teléfonos. */
export async function deletePost({
  id,
  ownerId,
  photoPath,
}: Pick<Post, 'id' | 'ownerId' | 'photoPath'>) {
  await requireNetwork();
  const findReceived = async (name: 'notices' | 'sightings') =>
    (
      await getDocs(
        query(collection(db, name), where('ownerId', '==', ownerId), where('postId', '==', id)),
      )
    ).docs;
  const [notices, sightings] = await withDeadline(
    Promise.all([findReceived('notices'), findReceived('sightings')]),
  );
  await changePost(
    id,
    (transaction) => {
      [...notices, ...sightings].forEach((item) => transaction.delete(item.ref));
      transaction.delete(getPostRef(id));
    },
    () => {},
  );
  deletePhoto(photoPath);
  notices.forEach((notice) => deletePhoto(notice.data().photoPath));
}
