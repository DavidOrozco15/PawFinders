// SEG-09: lo que el panel del dueño muestra de la app. Nunca entrega teléfonos, señas secretas ni contraseñas.
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

import { listAnnouncements } from './announcements.js';
import { getFreshness } from './freshness.js';
import { liftExpired } from './moderation.js';
import { listCases } from './panel.js';
import { PanelError } from './panel-error.js';
import { getCity } from './public-post.js';

/** Las más recientes. Con más de estas, las cifras y la búsqueda tendrán que hacerse en el servidor. */
const MAX_POSTS = 2000;
const MAX_USERS = 5000;
const MAX_ACTIONS = 300;
const AUTH_PAGE = 1000;

const toTime = (value) => value?.toMillis() ?? null;
const toDate = (value) => value?.toDate() ?? null;
const byDate = (a, b) => b.createdAt - a.createdAt;
const count = async (query) => (await query.count().get()).data().count;
const checkId = (id) => {
  if (!/^[\w-]{1,200}$/.test(id)) throw new PanelError(404, 'no-existe');
};

function readPost(item) {
  const post = item.data();
  const { name, species, sex, breed, color, status, place, ownerId, location } = post;
  return {
    id: item.id,
    name,
    species,
    sex,
    breed,
    color,
    status,
    place,
    ownerId,
    point: location ? [location.latitude, location.longitude] : null,
    // Un caso cerrado ya no guarda su punto, solo el municipio.
    city: location ? getCity(location) : (post.city ?? ''),
    createdAt: toTime(post.createdAt),
    lostAt: toTime(post.lostAt),
    closedAt: toTime(post.closedAt),
    returnedBy: post.returnedBy ?? null,
    /** Sigue activa, pero su dueño lleva 30 días sin responder. */
    offMap:
      ['perdida', 'encontrada'].includes(post.status) &&
      getFreshness({
        createdAt: toDate(post.createdAt),
        updatedAt: toDate(post.updatedAt),
        confirmedAt: toDate(post.confirmedAt),
      }).offMap,
    removal: post.removal && {
      reason: post.removal.reason,
      message: post.removal.message,
      from: post.removal.from,
      at: toTime(post.removal.at),
    },
  };
}

async function listAccounts() {
  const accounts = [];
  let pageToken;
  do {
    const page = await getAuth().listUsers(AUTH_PAGE, pageToken);
    accounts.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken && accounts.length < MAX_USERS);
  return accounts;
}

const readSuspension = (data) =>
  data && {
    reason: data.reason,
    message: data.message,
    until: toTime(data.until),
    createdAt: toTime(data.createdAt),
  };

/** Todo lo que las secciones listan, buscan y cuentan. */
export async function readPanel(owner) {
  // De noche también se hace solo. Así la lista nunca muestra una suspensión vencida.
  await liftExpired();
  const db = getFirestore();
  const [posts, accounts, profiles, suspensions, cases, notices, sightings, claims, announcements] =
    await Promise.all([
      db.collection('posts').orderBy('createdAt', 'desc').limit(MAX_POSTS).get(),
      listAccounts(),
      db.collection('users').select('name', 'photoPath').limit(MAX_USERS).get(),
      db.collection('suspensions').get(),
      listCases(),
      count(db.collection('notices')),
      count(db.collection('sightings')),
      count(db.collection('claims')),
      listAnnouncements(),
    ]);
  const profileById = new Map(profiles.docs.map((item) => [item.id, item.data()]));
  const suspensionById = new Map(suspensions.docs.map((item) => [item.id, item.data()]));
  const seen = (metadata) => Date.parse(metadata.lastRefreshTime ?? metadata.lastSignInTime);
  return {
    email: owner.email,
    cases,
    announcements,
    totals: { notices, sightings, claims },
    posts: posts.docs.map(readPost),
    users: accounts
      .map(({ uid, email, emailVerified, metadata, customClaims }) => ({
        id: uid,
        name: profileById.get(uid)?.name ?? '',
        hasPhoto: Boolean(profileById.get(uid)?.photoPath),
        email: email ?? '',
        confirmed: emailVerified,
        admin: customClaims?.admin === true,
        createdAt: Date.parse(metadata.creationTime),
        seenAt: seen(metadata) || null,
        suspension: readSuspension(suspensionById.get(uid)) ?? null,
      }))
      .sort(byDate),
  };
}

const findBy = async (collection, field, value) =>
  (await getFirestore().collection(collection).where(field, '==', value).get()).docs;

async function readNames(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const db = getFirestore();
  const people = await db.getAll(...unique.map((id) => db.doc(`users/${id}`)));
  return new Map(people.map((item) => [item.id, item.get('name') ?? '']));
}

const senders = { notices: 'finderId', sightings: 'spotterId', claims: 'claimantId' };
const kinds = { notices: 'aviso', sightings: 'pista', claims: 'reclamo' };

/** Un aviso, una pista o un reclamo, sin el teléfono ni la seña. */
function readMessage(item) {
  const collection = item.ref.parent.id;
  const data = item.data();
  return {
    id: item.id,
    kind: kinds[collection],
    postId: data.postId,
    personId: data[senders[collection]],
    place: data.place ?? '',
    note: data.note ?? '',
    hasPhoto: Boolean(data.photoPath),
    point: data.location ? [data.location.latitude, data.location.longitude] : null,
    seenAt: toTime(data.seenAt),
    createdAt: toTime(data.createdAt),
    openedAt: toTime(data.openedAt),
    answer: data.answer ?? null,
    /** Alguno de los dos compartió su teléfono en ese aviso. No dice cuál es. */
    shared: Boolean(data.finderContact || data.ownerContact || data.keeperContact),
  };
}

const readReport = (item) => ({
  caseId: `reporte_${item.get('kind')}_${item.get('targetId')}`,
  kind: item.get('kind'),
  reason: item.get('reason'),
  createdAt: toTime(item.get('createdAt')),
});

const readActions = (docs) =>
  docs
    .map((item) => {
      const { createdAt, action, target, reason, days, to, replied } = item.data();
      return { action, target, reason, days, to, replied, createdAt: toTime(createdAt) };
    })
    .sort(byDate);

/** Una publicación con todo lo que recibió. */
export async function readPostDetail(id) {
  checkId(id);
  const item = await getFirestore().doc(`posts/${id}`).get();
  if (!item.exists) throw new PanelError(404, 'no-existe');
  const [reports, actions, ...received] = await Promise.all([
    findBy('reports', 'targetId', id),
    findBy('adminActions', 'target', id),
    ...Object.keys(senders).map((name) => findBy(name, 'postId', id)),
  ]);
  const messages = received.flat().map(readMessage).sort(byDate);
  const names = await readNames(messages.map(({ personId }) => personId));
  return {
    ...readPost(item),
    description: item.get('description') ?? '',
    extraPhotos: (item.get('morePhotos') ?? []).length,
    alertKm: item.get('alertKm') ?? null,
    reports: reports.map(readReport).sort(byDate),
    actions: readActions(actions),
    messages: messages.map((message) => ({
      ...message,
      person: names.get(message.personId) ?? '',
    })),
  };
}

/** Lo que hizo una persona. Sus publicaciones ya están en `readPanel`. */
export async function readUserDetail(uid) {
  checkId(uid);
  const db = getFirestore();
  const [note, reported, sent, complaints, actions, pets, ...messages] = await Promise.all([
    db.doc(`userNotes/${uid}`).get(),
    findBy('reports', 'reportedId', uid),
    count(db.collection('reports').where('reporterId', '==', uid)),
    findBy('complaints', 'uid', uid),
    findBy('adminActions', 'target', uid),
    count(db.collection(`users/${uid}/pets`)),
    ...Object.entries(senders).map(([name, field]) => findBy(name, field, uid)),
  ]);
  return {
    note: note.get('note') ?? '',
    pets,
    reportsSent: sent,
    reports: reported.map(readReport).sort(byDate),
    complaints: complaints
      .map((item) => ({
        caseId: `mensaje_${item.id}`,
        kind: item.get('kind'),
        text: item.get('text'),
        createdAt: toTime(item.get('createdAt')),
      }))
      .sort(byDate),
    messages: messages.flat().map(readMessage).sort(byDate),
    actions: readActions(actions),
  };
}

const photoPlaces = {
  publicacion: 'posts',
  aviso: 'notices',
  pista: 'sightings',
  reclamo: 'claims',
  persona: 'users',
  anuncio: 'announcements',
};

/** `index` es 0 para la foto principal y sigue con las demás. */
export async function getPanelPhoto(kind, id, index = 0) {
  checkId(id);
  if (!Object.hasOwn(photoPlaces, kind)) throw new PanelError(404, 'no-existe');
  const item = await getFirestore().doc(`${photoPlaces[kind]}/${id}`).get();
  const path = [item.get('photoPath'), ...(item.get('morePhotos') ?? [])][index];
  if (!path) throw new PanelError(404, 'no-existe');
  return path;
}

/** Lo que se hizo desde el panel, de lo más reciente a lo más antiguo. */
export async function listActions() {
  const { docs } = await getFirestore()
    .collection('adminActions')
    .orderBy('createdAt', 'desc')
    .limit(MAX_ACTIONS)
    .get();
  return readActions(docs);
}
