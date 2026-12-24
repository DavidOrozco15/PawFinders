import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/firestore';

import { compareTraits, DAY, isMatch, SIMILAR_DAYS } from './match.js';
import { describeMatches } from './messages.js';
import { isBlocked, sendPush } from './push.js';
import { getDistance } from './zone.js';

/** Un reporte nuevo le muestra a su dueño, cuando más, estas encontradas: primero las más parecidas. */
const MAX_NEW = 10;

const isActive = (post) => ['perdida', 'encontrada'].includes(post?.status) && Boolean(post.lostAt);
const toSighted = (post) => ({ ...post, date: post.lostAt.toDate() });
const fits = (lost, found) =>
  lost?.status === 'perdida' &&
  found?.status === 'encontrada' &&
  lost.ownerId !== found.ownerId &&
  isMatch(toSighted(lost), toSighted(found));

const getPostRef = (id) => getFirestore().doc(`posts/${id}`);

/** Cuánto se parecen: primero el color, después el sexo y de último la distancia. */
const rank = (lost, found) => {
  const { color, sex } = compareTraits(lost, found);
  return (color ? 0 : 200) + (sex ? 0 : 100) + getDistance(lost.location, found.location) / 1000;
};

/** Publicaciones contrarias que se parecen a esta. */
async function findCandidates(post) {
  const lost = post.status === 'perdida';
  const date = post.lostAt.toMillis();
  const [from, to] = lost ? [-1, SIMILAR_DAYS] : [-SIMILAR_DAYS, 1];
  const { docs } = await getFirestore()
    .collection('posts')
    .where('status', '==', lost ? 'encontrada' : 'perdida')
    .where('species', '==', post.species)
    .where('lostAt', '>=', Timestamp.fromMillis(date + from * DAY))
    .where('lostAt', '<=', Timestamp.fromMillis(date + to * DAY))
    .get();
  const similar = docs.filter((item) => (lost ? fits(post, item.data()) : fits(item.data(), post)));
  if (!lost) return similar;
  return similar.sort((a, b) => rank(post, a.data()) - rank(post, b.data())).slice(0, MAX_NEW);
}

/** Coincidencias ya guardadas donde está la publicación. `field` es `lostId` o `foundId`. */
const findSaved = async (field, id) =>
  (await getFirestore().collectionGroup('matches').where(field, '==', id).get()).docs;

/**
 * Deja una coincidencia como están ahora las dos publicaciones. Devuelve sus datos solo si es nueva:
 * una que dejó de parecerse se esconde sin borrarla, para que editar no repita la notificación.
 */
const savePair = (lostId, foundId, ownerId) =>
  getFirestore().runTransaction(async (transaction) => {
    const ref = getFirestore().doc(`users/${ownerId}/matches/${lostId}_${foundId}`);
    const [lost, found, saved] = (
      await transaction.getAll(getPostRef(lostId), getPostRef(foundId), ref)
    ).map((item) => item.data());
    if (!isActive(lost) || !isActive(found) || lost.status === found.status) {
      if (saved) transaction.delete(ref);
      return null;
    }
    const match = {
      lostId,
      foundId,
      foundOwnerId: found.ownerId,
      petName: lost.name,
      species: found.species,
      sex: found.sex ?? null,
      breed: found.breed,
      color: found.color,
      photoPath: found.photoPath,
      place: found.place,
      foundAt: found.lostAt,
      distance: Math.round(getDistance(lost.location, found.location)),
      hidden: !fits(lost, found),
    };
    if (saved) {
      transaction.update(ref, match);
      return null;
    }
    if (match.hidden) return null;
    transaction.create(ref, {
      ...match,
      createdAt: FieldValue.serverTimestamp(),
      openedAt: null,
      dismissedAt: null,
    });
    return match;
  });

/** Una sola notificación por mascota perdida, aunque se parezcan varias. */
async function notifyOwner(ownerId, matches) {
  const blocked = await Promise.all(matches.map((match) => isBlocked(ownerId, match.foundOwnerId)));
  const visible = matches.filter((_, index) => !blocked[index]);
  if (visible.length === 0) return;
  await sendPush(ownerId, describeMatches(visible), visible[0].foundOwnerId);
}

/** Compara una publicación con las contrarias, y corrige o borra las coincidencias que ya tenía. */
async function syncMatches(id) {
  const post = (await getPostRef(id).get()).data();
  const [asLost, asFound, candidates] = await Promise.all([
    findSaved('lostId', id),
    findSaved('foundId', id),
    isActive(post) ? findCandidates(post) : [],
  ]);
  const pairs = new Map();
  const add = (lostId, foundId, ownerId) =>
    pairs.set(`${lostId}_${foundId}`, [lostId, foundId, ownerId]);
  for (const item of [...asLost, ...asFound]) {
    add(item.get('lostId'), item.get('foundId'), item.ref.parent.parent.id);
  }
  for (const other of candidates) {
    if (post.status === 'perdida') add(id, other.id, post.ownerId);
    else add(other.id, id, other.get('ownerId'));
  }
  /** Las nuevas de cada mascota perdida. */
  const created = new Map();
  await Promise.all(
    [...pairs.values()].map(async ([lostId, foundId, ownerId]) => {
      const match = await savePair(lostId, foundId, ownerId);
      if (!match) return;
      const { matches = [] } = created.get(lostId) ?? {};
      created.set(lostId, { ownerId, matches: [...matches, match] });
    }),
  );
  await Promise.all(
    [...created.values()].map(({ ownerId, matches }) => notifyOwner(ownerId, matches)),
  );
}

/** Lo que cambia una coincidencia. Lo demás, como el radio de avisos, no la toca. */
const watched = [
  'status',
  'name',
  'species',
  'sex',
  'breed',
  'color',
  'photoPath',
  'place',
  'location',
  'lostAt',
];
const isSame = (a, b) => a === b || (a?.isEqual?.(b) ?? false);

/**
 * PUB-08: cada publicación nueva se compara en los dos sentidos, y el dueño de la perdida se entera de
 * las parecidas. Al cerrar, retirar o borrar cualquiera de las dos, la coincidencia desaparece.
 */
export const cruzarPublicacion = onDocumentWritten(
  { region: 'us-central1', maxInstances: 5, document: 'posts/{postId}' },
  async ({ params, data }) => {
    const [before, after] = [data.before.data(), data.after.data()];
    if (before && after && watched.every((key) => isSame(before[key], after[key]))) return;
    await syncMatches(params.postId);
  },
);
