import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

import { getCity } from './public-post.js';

/** PRI-03: días que se guardan los avisos, las pistas y los reclamos de un caso cerrado. */
export const KEEP_DAYS = 30;

const DAY = 24 * 60 * 60 * 1000;
/** Casos por ejecución. Si hay más, siguen al otro día. */
const MAX_CASES = 200;

/** Borra una carpeta de fotos. También se lleva las que quedaron sueltas por un envío que falló. */
export const deletePhotos = (folder) =>
  getStorage()
    .bucket()
    .deleteFiles({ prefix: `${folder}/` });

/**
 * Borra un aviso, una pista o un reclamo, con su teléfono y sus fotos. `item` es el documento.
 */
export async function deleteMessage(item) {
  const { ownerId, finderId, spotterId, keeperId, claimantId, postId } = item.data();
  const kind = item.ref.parent.id;
  if (kind === 'notices') await deletePhotos(`notices/${ownerId}/${finderId}/${postId}`);
  if (kind === 'sightings') await deletePhotos(`sightings/${ownerId}/${spotterId}/${item.id}`);
  if (kind === 'claims') await deletePhotos(`claims/${keeperId}/${claimantId}/${postId}`);
  await getFirestore().recursiveDelete(item.ref);
}

/** Avisos, pistas y reclamos donde `field` vale `value`. */
export async function findMessages(field, value) {
  const collections = {
    postId: ['notices', 'sightings', 'claims'],
    ownerId: ['notices', 'sightings'],
    finderId: ['notices'],
    spotterId: ['sightings'],
    keeperId: ['claims'],
    claimantId: ['claims'],
  }[field];
  const found = await Promise.all(
    collections.map((name) => getFirestore().collection(name).where(field, '==', value).get()),
  );
  return found.flatMap(({ docs }) => docs);
}

/**
 * PRI-03: al cerrar un caso, su lugar y sus detalles dejan de estar guardados. La publicación la puede
 * leer cualquier cuenta, así que no basta con que la app no los muestre. Quedan la foto principal y el
 * municipio, para las cifras del panel.
 */
export async function clearClosedPost(ref, { closedAt, location, morePhotos = [] }) {
  // Primero las fotos: si algo falla, la función se repite y las encuentra otra vez.
  await Promise.all(
    morePhotos.map((path) => getStorage().bucket().file(path).delete({ ignoreNotFound: true })),
  );
  await ref.update({
    ...(location && { city: getCity(location) }),
    location: null,
    place: '',
    description: '',
    behavior: null,
    morePhotos: [],
    cleanAt: Timestamp.fromMillis(closedAt.toMillis() + KEEP_DAYS * DAY),
  });
}

/**
 * PRI-03: borra lo que recibieron los casos que ya cumplieron el plazo. Quedan la foto principal, el nombre y que
 * volvió a casa, hasta que su dueño elimine la publicación. Devuelve cuántos casos limpió.
 */
export async function cleanClosedCases(now = new Date()) {
  const db = getFirestore();
  const due = await db
    .collection('posts')
    .where('cleanAt', '<=', Timestamp.fromDate(now))
    .limit(MAX_CASES)
    .get();
  for (const post of due.docs) {
    const messages = await findMessages('postId', post.id);
    await Promise.all(messages.map(deleteMessage));
    await db.doc(`users/${post.data().ownerId}/secretSigns/${post.id}`).delete();
    // Va de último: si algo falla, el caso se vuelve a intentar mañana.
    await post.ref.update({ cleanAt: FieldValue.delete() });
  }
  return due.size;
}
