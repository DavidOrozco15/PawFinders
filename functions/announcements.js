// Anuncios del dueño de la app para todas las cuentas: eventos, noticias y consejos. No son publicidad.
import { randomUUID } from 'node:crypto';

import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { logger } from 'firebase-functions';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/firestore';

import { deletePhotos } from './cleanup.js';
import { describeAnnouncement, describeReply } from './messages.js';
import { buildAction } from './moderation.js';
import { PanelError } from './panel-error.js';
import { sendPush, sendToAll } from './push.js';
import { isNight } from './zone.js';

const kinds = ['evento', 'noticia', 'consejo'];
/** Los mismos máximos están en el formulario, en `web/panel/anuncios.js`. */
const MAX_TITLE = 80;
const MAX_TEXT = 2000;
const MAX_PLACE = 120;
const MAX_LINK = 500;
const MAX_PHOTO = 5 * 1024 * 1024;
const MAX_ITEMS = 300;
const ALREADY_EXISTS = 6;

const check = (valid) => {
  if (!valid) throw new PanelError(400, 'datos');
};
const getRef = (id) => getFirestore().doc(`announcements/${id}`);
const toTime = (value) => value?.toMillis() ?? null;

function readText(value, max, required = false) {
  check(typeof value === 'string');
  const text = value.trim();
  check(text.length <= max && (!required || text.length > 0));
  return text;
}

function readTime(value) {
  check(Number.isInteger(value) && Math.abs(value) < 8.64e15);
  return Timestamp.fromMillis(value);
}

function isLink(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Lo que se escribe en el formulario, revisado. */
function readContent({ kind, title, text, place, startsAt, until, link }) {
  check(kinds.includes(kind));
  const isEvent = kind === 'evento';
  const content = {
    kind,
    title: readText(title, MAX_TITLE, true),
    text: readText(text, MAX_TEXT, true),
    place: isEvent ? readText(place, MAX_PLACE) : '',
    startsAt: isEvent ? readTime(startsAt) : null,
    until: readTime(until),
    link: readText(link, MAX_LINK),
  };
  check(!content.link || isLink(content.link));
  // Un evento no puede dejar de verse antes de empezar.
  check(!isEvent || until >= startsAt);
  return content;
}

/** Guarda la foto, que llega como JPG en base64, y devuelve su ruta. */
async function savePhoto(id, photo) {
  check(typeof photo === 'string');
  const file = Buffer.from(photo, 'base64');
  check(file.length < MAX_PHOTO && file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])));
  // Un nombre nuevo cada vez, para que ningún teléfono muestre la anterior.
  const path = `announcements/${id}/${Date.now()}.jpg`;
  await getStorage()
    .bucket()
    .file(path)
    .save(file, {
      contentType: 'image/jpeg',
      resumable: false,
      // La app abre las fotos con esta clave. Las que suben las personas la reciben solas.
      metadata: { metadata: { firebaseStorageDownloadTokens: randomUUID() } },
    });
  return path;
}

const deletePhoto = (path) =>
  path && getStorage().bucket().file(path).delete({ ignoreNotFound: true });

async function readSaved(id) {
  const saved = await getRef(id).get();
  if (!saved.exists) throw new PanelError(404, 'no-existe');
  return saved;
}

const announcementActions = {
  /** El `id` lo pone el panel: repetir un envío que falló no lo publica ni lo notifica dos veces. */
  async publicar(owner, id, { photo = null, notify, ...data }) {
    const content = readContent(data);
    check(typeof notify === 'boolean' && content.until.toMillis() > Date.now());
    if ((await getRef(id).get()).exists) return;
    const photoPath = photo === null ? null : await savePhoto(id, photo);
    const db = getFirestore();
    const batch = db.batch();
    batch.create(getRef(id), {
      ...content,
      photoPath,
      notify,
      createdAt: FieldValue.serverTimestamp(),
    });
    batch.create(db.collection('adminActions').doc(), buildAction(owner, 'anunciar', id));
    try {
      await batch.commit();
    } catch (error) {
      await deletePhoto(photoPath);
      if (error.code !== ALREADY_EXISTS) throw error;
    }
  },
  /** Corrige lo publicado, sin volver a notificar. Sin `photo` queda la misma y con `null` se quita. */
  async corregir(owner, id, { photo, ...data }) {
    const content = readContent(data);
    const saved = await readSaved(id);
    const before = saved.get('photoPath');
    const photoPath =
      photo === undefined ? before : photo === null ? null : await savePhoto(id, photo);
    const db = getFirestore();
    const batch = db.batch();
    batch.update(saved.ref, { ...content, photoPath, updatedAt: FieldValue.serverTimestamp() });
    batch.create(db.collection('adminActions').doc(), buildAction(owner, 'corregir-anuncio', id));
    await batch.commit();
    if (photoPath !== before) await deletePhoto(before);
  },
  async borrar(owner, id) {
    const { ref } = await readSaved(id);
    await deletePhotos(`announcements/${id}`);
    const db = getFirestore();
    const batch = db.batch();
    batch.delete(ref);
    batch.create(db.collection('adminActions').doc(), buildAction(owner, 'borrar-anuncio', id));
    await batch.commit();
  },
};

export async function changeAnnouncement(owner, id, { action, ...data } = {}) {
  check(/^[\w-]{1,40}$/.test(id) && Object.hasOwn(announcementActions, action));
  await announcementActions[action](owner, id, data);
}

/** Todos, también los que ya no se ven en la app, del más reciente al más antiguo. */
export async function listAnnouncements() {
  const { docs } = await getFirestore()
    .collection('announcements')
    .orderBy('createdAt', 'desc')
    .limit(MAX_ITEMS)
    .get();
  return docs.map((item) => {
    const { kind, title, text, place, link, photoPath, notify, startsAt, until, createdAt } =
      item.data();
    return {
      id: item.id,
      kind,
      title,
      text,
      place,
      link,
      notify,
      hasPhoto: Boolean(photoPath),
      startsAt: toTime(startsAt),
      until: toTime(until),
      createdAt: toTime(createdAt),
    };
  });
}

/** Anota que ya se notificó. Firebase puede repetir un evento, y nadie debe recibirlo dos veces. */
const claimSending = (ref) =>
  getFirestore().runTransaction(async (transaction) => {
    const item = await transaction.get(ref);
    if (!item.exists || item.get('notifiedAt')) return false;
    transaction.update(ref, { notifiedAt: FieldValue.serverTimestamp() });
    return true;
  });

/** NOT-01: a todas las cuentas, menos las suspendidas y las que apagaron los anuncios. */
export const avisarAnuncio = onDocumentCreated(
  {
    region: 'us-central1',
    maxInstances: 1,
    timeoutSeconds: 300,
    document: 'announcements/{announcementId}',
  },
  async ({ params, data }) => {
    const announcement = data.data();
    if (!announcement.notify || !(await claimSending(data.ref))) return;
    const db = getFirestore();
    const [muted, suspended] = await Promise.all([
      db.collection('alertSettings').where('announcements', '==', false).select().get(),
      db.collection('suspensions').select().get(),
    ]);
    const skipped = new Set([...muted.docs, ...suspended.docs].map(({ id }) => id));
    const message = describeAnnouncement(params.announcementId, announcement);
    // De noche no suena para nadie, aunque haya apagado el silencio: un anuncio puede esperar.
    const quiet = isNight(new Date()) ? { ...message, channel: 'noche' } : message;
    const sent = await sendToAll(quiet, skipped);
    logger.info('Anuncio notificado', { id: params.announcementId, sent });
  },
);

/** PER-05: el dueño respondió un mensaje de "Escríbenos", o cambió su respuesta. */
export const avisarRespuesta = onDocumentUpdated(
  { region: 'us-central1', maxInstances: 5, document: 'complaints/{complaintId}' },
  async ({ data }) => {
    const [before, after] = [data.before.data(), data.after.data()];
    if (!after.reply || after.reply === before.reply) return;
    await sendPush(after.uid, describeReply(), after.uid);
  },
);
