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

import { DEFAULT_KM } from '../../functions/zone.js';

import { getErrorCode } from './auth-errors';
import { db } from './firebase';
import { BUCARAMANGA, type Coords } from './location';
import type { Sex, Species } from './pets';
import type { Removal } from './moderation';
import { requireNetwork } from './network';
import { isActive } from './pet-text';
import { getPhotoPaths } from './photo-list';
import { deletePhoto, deleteUnused, getPhotoUrl, storePhotos, type PhotoDraft } from './photos';
import { UserError, withDeadline } from './saving';
import { isSameDay } from './time-text';
import { useWatched, type Watched } from './use-watched';

export type Behavior = 'mansa' | 'asustadiza' | 'no-perseguir';

/**
 * Cómo volvió a casa: por un aviso, por su cuenta, porque su dueño la encontró o, si alguien la
 * cuidaba, porque apareció su `familia`.
 */
export type Return = 'aviso' | 'sola' | 'busqueda' | 'familia';

/**
 * PUB-02 y PUB-08. Los textos vacíos y los `null` son datos que la persona no dio. En una mascota
 * encontrada, `location`, `place` y `lostAt` dicen dónde y cuándo apareció.
 */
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
  /** `encontrada`: alguien la cuida y busca a su familia. */
  /** `retirada`: SEG-09, la quitó el panel del dueño de la app. Solo la ve quien la publicó. */
  status: 'perdida' | 'encontrada' | 'en-casa' | 'retirada';
  /** La foto principal. */
  photoPath: string;
  /** Las demás, hasta 3. */
  morePhotos: string[];
  createdAt: Date;
  updatedAt: Date | null;
  /** BUS-07: la última vez que su dueño dijo que sigue vigente. */
  confirmedAt: Date | null;
  /** Cuándo se cerró el caso. */
  closedAt: Date | null;
  returnedBy: Return | null;
  /** Por qué se retiró. */
  removal: Removal | null;
  /** BUS-04: hasta cuántos kilómetros se avisa. */
  alertKm: number;
};

export type NewPost = PostContent & {
  id: string;
  petId: string | null;
  /** La principal va de primera. */
  photos: PhotoDraft[];
  /** PUB-08: solo en una mascota encontrada. En una perdida es `null`. */
  secretSign: string | null;
};

/** SEG-08: ya se hicieron las 2 publicaciones del día. */
export class PostLimitError extends Error {}

const getPostRef = (id: string) => doc(db, 'posts', id);
/** La seña secreta va aparte: la publicación la lee cualquier cuenta. */
const getSignRef = (uid: string, id: string) => doc(db, 'users', uid, 'secretSigns', id);
const getLimitRef = (uid: string) => doc(db, 'users', uid, 'limits', 'posts');

export const createPostId = () => doc(collection(db, 'posts')).id;

function readPost(id: string, data: DocumentData): Post {
  const { location, lostAt, createdAt, updatedAt, confirmedAt, closedAt, returnedBy, ...rest } =
    data;
  return {
    ...(rest as Omit<
      Post,
      | 'id'
      | 'location'
      | 'lostAt'
      | 'createdAt'
      | 'updatedAt'
      | 'confirmedAt'
      | 'closedAt'
      | 'returnedBy'
    >),
    id,
    // Las publicaciones viejas solo tienen una foto.
    morePhotos: rest.morePhotos ?? [],
    // PRI-03: un caso cerrado ya no guarda su lugar, y ninguna pantalla lo muestra.
    location: location
      ? { latitude: location.latitude, longitude: location.longitude }
      : BUCARAMANGA,
    lostAt: lostAt.toDate(),
    createdAt: createdAt.toDate(),
    updatedAt: updatedAt?.toDate() ?? null,
    confirmedAt: confirmedAt?.toDate() ?? null,
    closedAt: closedAt?.toDate() ?? null,
    returnedBy: returnedBy ?? null,
    removal: rest.removal ?? null,
    alertKm: rest.alertKm ?? DEFAULT_KM,
  };
}

/** Primero las activas y, en cada grupo, la más reciente. */
export const comparePosts = (a: Post, b: Post) =>
  Number(!isActive(a)) - Number(!isActive(b)) ||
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
        // Las reglas no muestran una publicación retirada: para los demás ya no está.
        (error) =>
          onChange(
            getErrorCode(error) === 'permission-denied'
              ? { data: null, failed: false }
              : { failed: true },
          ),
      ),
    [id],
  );
  return useWatched(watchPost);
}

/** PUB-08: seña que guardó quien cuida a la mascota. Nadie más la puede leer. */
export function useSecretSign(id: string): Watched<string> {
  const watchSign = useCallback(
    (uid: string, onChange: (state: Watched<string>) => void) =>
      onSnapshot(
        getSignRef(uid, id),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (!snapshot.exists() && snapshot.metadata.fromCache) onChange({ failed: true });
          else onChange({ data: snapshot.data()?.text ?? '', failed: false });
        },
        () => onChange({ failed: true }),
      ),
    [id],
  );
  return useWatched(watchSign);
}

/** La publicación lleva sus propias copias: las fotos de la ficha solo las puede ver su dueño. */
async function storePostPhotos(
  uid: string,
  { id, photos }: NewPost,
  uploaded: string[],
  onUploaded: (paths: string[]) => void,
) {
  const copies = await Promise.all(
    photos.map(async ({ path, uri }) => ({
      path: null,
      uri: uri ?? (await getPhotoUrl(path ?? '')),
    })),
  );
  return storePhotos(`posts/${uid}/${id}`, copies, uploaded, onUploaded);
}

const saveSign = (transaction: Transaction, uid: string, id: string, text: string) =>
  transaction.set(getSignRef(uid, id), { text, updatedAt: serverTimestamp() });

/**
 * Publica el reporte. Se puede repetir con el mismo `id`: si un intento anterior alcanzó a
 * guardarse, no lo duplica. `uploaded` son las fotos que ya subió ese intento.
 */
export async function publishPost(
  uid: string,
  post: NewPost,
  uploaded: string[],
  onUploaded: (paths: string[]) => void,
) {
  const [saved, limit] = await withDeadline(
    Promise.all([getDoc(getPostRef(post.id)), getDoc(getLimitRef(uid))]),
  );
  if (saved.exists()) return;
  const previous: Timestamp | null = limit.data()?.previous ?? null;
  // Evita subir las fotos en vano. Quien decide es el servidor, en `firebase/firestore.rules`.
  if (previous && isSameDay(previous.toDate(), new Date())) throw new PostLimitError();

  const [photoPath, ...morePhotos] = await storePostPhotos(uid, post, uploaded, onUploaded);

  const { id, photos: _photos, secretSign, location, lostAt, ...data } = post;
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
      status: secretSign === null ? 'perdida' : 'encontrada',
      photoPath,
      morePhotos,
      location: new GeoPoint(location.latitude, location.longitude),
      lostAt: Timestamp.fromDate(lostAt),
      createdAt: serverTimestamp(),
    });
    if (secretSign !== null) saveSign(transaction, uid, id, secretSign);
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

/**
 * PUB-06: corrige un reporte activo y borra las fotos que ya no se usan. `secretSign` es `null` si la
 * mascota está perdida.
 */
export async function updatePost(
  post: Post,
  content: PostContent,
  photos: PhotoDraft[],
  secretSign: string | null,
) {
  await requireNetwork();
  const { location, lostAt, ...data } = content;
  const paths = await storePhotos(`posts/${post.ownerId}/${post.id}`, photos);
  const [photoPath, ...morePhotos] = paths;
  await changePost(
    post.id,
    (transaction, { status }) => {
      if (status === 'retirada') throw new UserError('Esta publicación fue retirada.');
      if (status === 'en-casa') throw new UserError('Este reporte ya se cerró.');
      transaction.update(getPostRef(post.id), {
        ...data,
        photoPath,
        morePhotos,
        location: new GeoPoint(location.latitude, location.longitude),
        lostAt: Timestamp.fromDate(lostAt),
        updatedAt: serverTimestamp(),
      });
      if (secretSign !== null) saveSign(transaction, post.ownerId, post.id, secretSign);
    },
    failMissing,
  );
  deleteUnused(getPhotoPaths(post), paths);
}

/** PUB-07: la mascota ya está en casa. Repetirlo no cambia nada. */
export const closePost = (id: string, returnedBy: Return | null) =>
  changePost(
    id,
    (transaction, { status }) => {
      if (status === 'retirada') throw new UserError('Esta publicación fue retirada.');
      if (status === 'en-casa') return;
      transaction.update(getPostRef(id), {
        status: 'en-casa',
        returnedBy,
        closedAt: serverTimestamp(),
      });
    },
    failMissing,
  );

/** BUS-07: sigue vigente. Si ya había salido del mapa, vuelve. */
export const confirmPost = (id: string) =>
  changePost(
    id,
    (transaction, { status }) => {
      if (status === 'retirada') throw new UserError('Esta publicación fue retirada.');
      if (status === 'en-casa') throw new UserError('Este reporte ya se cerró.');
      transaction.update(getPostRef(id), { confirmedAt: serverTimestamp() });
    },
    failMissing,
  );

/** BUS-04: el servidor avisa a quienes quedan dentro del radio nuevo y aún no lo sabían. */
export const changeReach = (id: string, alertKm: number) =>
  changePost(
    id,
    (transaction, { status }) => {
      if (status !== 'perdida') throw new UserError('Este reporte ya se cerró.');
      transaction.update(getPostRef(id), { alertKm });
    },
    failMissing,
  );

/**
 * PUB-06: borra el reporte, sus fotos, su seña secreta y los avisos, pistas y reclamos que recibió, con
 * sus lugares y teléfonos.
 */
export async function deletePost({
  id,
  ownerId,
  photoPath,
  morePhotos,
}: Pick<Post, 'id' | 'ownerId' | 'photoPath' | 'morePhotos'>) {
  await requireNetwork();
  const findReceived = async (name: string, owner: string) =>
    (
      await getDocs(
        query(collection(db, name), where(owner, '==', ownerId), where('postId', '==', id)),
      )
    ).docs;
  const [notices, sightings, claims] = await withDeadline(
    Promise.all([
      findReceived('notices', 'ownerId'),
      findReceived('sightings', 'ownerId'),
      findReceived('claims', 'keeperId'),
    ]),
  );
  await changePost(
    id,
    (transaction) => {
      claims.forEach((item) => transaction.delete(doc(item.ref, 'private', 'contact')));
      [...notices, ...sightings, ...claims].forEach((item) => transaction.delete(item.ref));
      transaction.delete(getSignRef(ownerId, id));
      transaction.delete(getPostRef(id));
    },
    () => {},
  );
  getPhotoPaths({ photoPath, morePhotos }).forEach(deletePhoto);
  [...notices, ...sightings, ...claims].forEach((item) => deletePhoto(item.data().photoPath));
}
