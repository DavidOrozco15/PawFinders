// SEG-09: lo que el dueño de la app puede hacer desde el panel. Cada acción queda en `adminActions`.
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';

import { deleteAccount } from './account.js';
import { deleteMessage, deletePhotos, findMessages } from './cleanup.js';
import { PanelError } from './panel-error.js';

const DAY = 24 * 60 * 60 * 1000;
const MAX_TEXT = 1000;
/** Los textos de cada motivo están en la app, en `src/lib/moderation.ts`. */
const removalReasons = ['falsa', 'dinero', 'maltrato', 'ofensiva', 'repetida', 'otra'];
const suspensionReasons = ['falsas', 'dinero', 'acoso', 'maltrato', 'normas'];
const suspensionDays = [7, 30, null];
const messageCollections = { aviso: 'notices', pista: 'sightings', reclamo: 'claims' };
/** Motivo de las publicaciones que se ocultan al suspender a su dueño. Vuelven al reactivarlo. */
const SUSPENSION = 'suspension';

const check = (valid) => {
  if (!valid) throw new PanelError(400, 'datos');
};
const checkText = (value) => check(typeof value === 'string' && value.length <= MAX_TEXT);
const isId = (value) => /^[\w-]{1,200}$/.test(value);

/** No guarda nombres ni correos: el historial sigue después de borrar una cuenta. */
export const buildAction = (owner, action, target, details = {}) => ({
  action,
  target,
  ...details,
  adminId: owner.uid,
  createdAt: FieldValue.serverTimestamp(),
});

const getActionRef = () => getFirestore().collection('adminActions').doc();
const logAction = (...action) => getActionRef().create(buildAction(...action));

async function readPost(id) {
  check(isId(id));
  const post = await getFirestore().doc(`posts/${id}`).get();
  if (!post.exists) throw new PanelError(404, 'no-existe');
  return post;
}

const buildRemoval = (post, reason, message) => ({
  status: 'retirada',
  removal: { from: post.get('status'), reason, message, at: FieldValue.serverTimestamp() },
});
const buildRestoration = (post) => ({
  status: post.get('removal').from,
  removal: FieldValue.delete(),
});

/** Los avisos de cercanía llevan una copia del nombre y la foto. */
async function deleteAlerts(postId) {
  const { docs } = await getFirestore()
    .collectionGroup('nearby')
    .where('postId', '==', postId)
    .get();
  await Promise.all(docs.map((item) => item.ref.delete()));
}

const postActions = {
  /** Deja de verse en el mapa, en las listas y en la web. Solo la ve su dueño, con el motivo. */
  async retirar(owner, post, { reason, message }) {
    check(removalReasons.includes(reason) && post.get('status') !== 'retirada');
    checkText(message);
    const batch = getFirestore().batch();
    batch.update(post.ref, buildRemoval(post, reason, message.trim()), {
      lastUpdateTime: post.updateTime,
    });
    batch.create(getActionRef(), buildAction(owner, 'retirar', post.id, { reason }));
    await batch.commit();
    await deleteAlerts(post.id);
  },
  async restaurar(owner, post) {
    check(post.get('status') === 'retirada');
    const batch = getFirestore().batch();
    batch.update(post.ref, buildRestoration(post), { lastUpdateTime: post.updateTime });
    batch.create(getActionRef(), buildAction(owner, 'restaurar', post.id));
    await batch.commit();
  },
  /** Como si su dueño dijera que ya está en casa. */
  async cerrar(owner, post) {
    check(['perdida', 'encontrada'].includes(post.get('status')));
    const batch = getFirestore().batch();
    batch.update(
      post.ref,
      {
        status: 'en-casa',
        closedAt: FieldValue.serverTimestamp(),
        returnedBy: post.get('status') === 'encontrada' ? 'familia' : null,
      },
      { lastUpdateTime: post.updateTime },
    );
    batch.create(getActionRef(), buildAction(owner, 'cerrar', post.id));
    await batch.commit();
  },
  async borrar(owner, post) {
    const ownerId = post.get('ownerId');
    await Promise.all((await findMessages('postId', post.id)).map(deleteMessage));
    await getFirestore().doc(`users/${ownerId}/secretSigns/${post.id}`).delete();
    await deletePhotos(`posts/${ownerId}/${post.id}`);
    // Va de última: si algo falla, se puede repetir.
    await post.ref.delete();
    await logAction(owner, 'borrar-publicacion', post.id);
  },
};

export async function changePost(owner, id, { action, ...data } = {}) {
  check(Object.hasOwn(postActions, action));
  await postActions[action](owner, await readPost(id), data);
}

/** Borra un aviso, una pista o un reclamo abusivo, con su foto y su teléfono. */
export async function removeMessage(owner, id, { kind } = {}) {
  check(isId(id) && Object.hasOwn(messageCollections, kind));
  const message = await getFirestore().doc(`${messageCollections[kind]}/${id}`).get();
  if (!message.exists) throw new PanelError(404, 'no-existe');
  await deleteMessage(message);
  await logAction(owner, `borrar-${kind}`, message.get('postId'));
}

async function setSuspended(user, suspended) {
  const claims = { ...user.customClaims };
  delete claims.suspended;
  await getAuth().setCustomUserClaims(user.uid, suspended ? { ...claims, suspended } : claims);
}

const findPosts = async (uid) =>
  (await getFirestore().collection('posts').where('ownerId', '==', uid).get()).docs;

/** Quita la suspensión y vuelve a mostrar lo que se ocultó por ella. */
async function lift(user) {
  const posts = (await findPosts(user.uid)).filter(
    (post) => post.get('removal')?.reason === SUSPENSION,
  );
  await setSuspended(user, false);
  const batch = getFirestore().batch();
  posts.forEach((post) => batch.update(post.ref, buildRestoration(post)));
  batch.delete(getFirestore().doc(`suspensions/${user.uid}`));
  await batch.commit();
}

const userActions = {
  /**
   * La app deja de mostrarle todo menos el motivo, "Escríbenos" y borrar su cuenta. Las reglas leen el
   * permiso `suspended` de su sesión, que se renueva sola en menos de una hora.
   */
  async suspender(owner, user, { reason, message, days, hide }) {
    check(suspensionReasons.includes(reason) && suspensionDays.includes(days));
    check(typeof hide === 'boolean');
    checkText(message);
    const posts = hide
      ? (await findPosts(user.uid)).filter((post) =>
          ['perdida', 'encontrada'].includes(post.get('status')),
        )
      : [];
    await setSuspended(user, true);
    const db = getFirestore();
    const batch = db.batch();
    batch.set(db.doc(`suspensions/${user.uid}`), {
      reason,
      message: message.trim(),
      until: days ? Timestamp.fromMillis(Date.now() + days * DAY) : null,
      createdAt: FieldValue.serverTimestamp(),
    });
    posts.forEach((post) => batch.update(post.ref, buildRemoval(post, SUSPENSION, '')));
    batch.create(getActionRef(), buildAction(owner, 'suspender', user.uid, { reason, days }));
    await batch.commit();
    await Promise.all(posts.map((post) => deleteAlerts(post.id)));
  },
  async reactivar(owner, user) {
    await lift(user);
    await logAction(owner, 'reactivar', user.uid);
  },
  async borrar(owner, user) {
    await deleteAccount(user, 'panel');
    await logAction(owner, 'borrar-cuenta', user.uid);
  },
};

export async function changeUser(owner, uid, { action, ...data } = {}) {
  check(isId(uid));
  if (action === 'nota') {
    checkText(data.note);
    await getFirestore()
      .doc(`userNotes/${uid}`)
      .set({ note: data.note.trim(), updatedAt: FieldValue.serverTimestamp() });
    await logAction(owner, 'nota', uid);
    return;
  }
  check(Object.hasOwn(userActions, action));
  const user = await getAuth()
    .getUser(uid)
    .catch(() => null);
  if (!user) throw new PanelError(404, 'no-existe');
  // El dueño no se puede dejar por fuera de su propio panel.
  if (user.customClaims?.admin) throw new PanelError(409, 'es-dueno');
  await userActions[action](owner, user, data);
}

/** Reactiva las cuentas cuya suspensión ya terminó. Devuelve cuántas. */
export async function liftExpired(now = new Date()) {
  const { docs } = await getFirestore()
    .collection('suspensions')
    .where('until', '<=', Timestamp.fromDate(now))
    .get();
  for (const { id, ref } of docs) {
    const user = await getAuth()
      .getUser(id)
      .catch(() => null);
    if (user) await lift(user);
    else await ref.delete();
  }
  return docs.length;
}
