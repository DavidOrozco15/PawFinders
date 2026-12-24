import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { logger } from 'firebase-functions';
import { onDocumentUpdated } from 'firebase-functions/firestore';
import { onRequest } from 'firebase-functions/https';
import { onSchedule } from 'firebase-functions/scheduler';

import { deleteAccount, readRequester } from './account.js';
import { changeAnnouncement } from './announcements.js';
import { cleanClosedCases, clearClosedPost } from './cleanup.js';
import { changePost, changeUser, liftExpired, removeMessage } from './moderation.js';
import { readCase, readOwner, saveCase } from './panel.js';
import {
  getPanelPhoto,
  listActions,
  readPanel,
  readPostDetail,
  readUserDetail,
} from './panel-data.js';
import { PanelError } from './panel-error.js';
import { renderClosed, renderError, renderMissing, renderPost } from './page.js';

initializeApp();

export * from './alerts.js';
export { avisarAnuncio, avisarRespuesta } from './announcements.js';
export * from './matches.js';
export { preguntarSiSigue } from './reminders.js';

/** Dirección de la app en Google Play. Vacía hasta que se publique: va en `functions/.env`. */
const STORE_URL = process.env.PLAY_STORE_URL ?? '';
const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true';

const headers = {
  // La página no lleva código, así que tampoco puede correr el que alguien intente meter en un texto.
  'Content-Security-Policy':
    "default-src 'none'; img-src 'self'; font-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
};
/** Un caso cerrado o borrado deja de verse en un minuto. */
const CACHE = 'public, max-age=0, s-maxage=60';

async function readPost(id) {
  const data = (await getFirestore().collection('posts').doc(id).get()).data();
  return data && { ...data, lostAt: data.lostAt.toDate() };
}

/** Por aquí pasa también la foto: su ruta guardada lleva el id de quien publicó. */
async function sendPhoto(response, { photoPath }) {
  const file = getStorage().bucket().file(photoPath);
  const [[photo], [metadata]] = await Promise.all([file.download(), file.getMetadata()]);
  response.type(metadata.contentType === 'image/png' ? 'png' : 'jpeg').send(photo);
}

/** Dirección con la que se abrió la página. Con Hosting de por medio llega en otro encabezado. */
function getOrigin(request) {
  const host = String(request.headers['x-forwarded-host'] ?? request.headers.host);
  return `${isEmulator ? 'http' : 'https'}://${host}`;
}

/**
 * CON-09 y PRI-01: página pública de una publicación, en `/p/{id}`, y su foto, en `/p/{id}/foto`.
 * Lee la publicación con permisos de servidor y entrega solo lo que arma `page.js`: las reglas
 * siguen cerradas para quien no tiene cuenta.
 */
export const publicacion = onRequest(
  { region: 'us-central1', maxInstances: 5, invoker: 'public' },
  async (request, response) => {
    response.set(headers);
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.status(405).send('');
      return;
    }
    const [, id, photo] = request.path.match(/^\/p\/(?!__)([\w-]{1,40})(\/foto)?\/?$/) ?? [];
    try {
      const post = id && (await readPost(id));
      response.set('Cache-Control', CACHE);
      if (!post || post.status === 'retirada') response.status(404).send(renderMissing());
      else if (post.status === 'en-casa')
        response.status(photo ? 404 : 200).send(renderClosed(post));
      else if (photo) await sendPhoto(response, post);
      else {
        const origin = getOrigin(request);
        const url = `${origin}/p/${id}`;
        // Al cambiar la foto cambia la dirección, y nadie sigue viendo la anterior.
        const version = post.photoPath.split('/').pop().replace(/\W/g, '');
        response.send(
          renderPost(post, {
            url,
            photoUrl: `${url}/foto?v=${version}`,
            links: { app: `pawfinders://publicacion/${id}`, store: STORE_URL },
          }),
        );
      }
    } catch (error) {
      logger.error('No se pudo mostrar la publicación', { id, error });
      response.set('Cache-Control', 'no-store').status(500).send(renderError());
    }
  },
);

/**
 * PER-04: borra la cuenta que hace la petición, desde la app o desde la página `/borrar-cuenta`. Pide una
 * sesión recién iniciada: así, un teléfono prestado o una sesión robada no bastan para borrarla.
 */
export const borrarCuenta = onRequest(
  // Hosting espera 60 segundos. En los emuladores también la llama la app abierta en el navegador.
  {
    region: 'us-central1',
    maxInstances: 5,
    invoker: 'public',
    timeoutSeconds: 60,
    cors: isEmulator,
  },
  async (request, response) => {
    response.set('Cache-Control', 'no-store');
    if (request.method !== 'POST') {
      response.status(405).json({ error: 'metodo' });
      return;
    }
    const requester = await readRequester(request.headers.authorization);
    if (!requester) {
      response.status(401).json({ error: 'sesion' });
      return;
    }
    try {
      await deleteAccount(requester, request.body?.from === 'web' ? 'web' : 'app');
      response.json({ deleted: true });
    } catch (error) {
      logger.error('No se pudo borrar una cuenta', { uid: requester.uid, message: error.message });
      response.status(500).json({ error: 'servidor' });
    }
  },
);

/** Panel web del dueño, en `/panel`. Cada petición comprueba el permiso antes de leer o cambiar algo. */
export const panel = onRequest(
  // Borrar una cuenta con muchas fotos tarda.
  { region: 'us-central1', maxInstances: 2, invoker: 'public', timeoutSeconds: 120 },
  async (request, response) => {
    response.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    try {
      const owner = await readOwner(request.headers.authorization);
      const id = String(request.query.id ?? '');
      switch (`${request.method} ${request.path.replace(/^\/panel\/api/, '')}`) {
        case 'GET /datos':
          response.json(await readPanel(owner));
          return;
        case 'GET /caso':
          response.json(await readCase(id));
          return;
        case 'POST /caso':
          await saveCase(owner, id, request.body);
          response.json(await readCase(id));
          return;
        case 'GET /foto':
          await sendPhoto(response, {
            photoPath: await getPanelPhoto(
              String(request.query.tipo),
              id,
              Number(request.query.numero ?? 0),
            ),
          });
          return;
        case 'GET /publicacion':
          response.json(await readPostDetail(id));
          return;
        case 'POST /publicacion':
          await changePost(owner, id, request.body);
          response.json({ done: true });
          return;
        case 'GET /persona':
          response.json(await readUserDetail(id));
          return;
        case 'POST /persona':
          await changeUser(owner, id, request.body);
          response.json({ done: true });
          return;
        case 'POST /mensaje':
          await removeMessage(owner, id, request.body);
          response.json({ done: true });
          return;
        case 'POST /anuncio':
          await changeAnnouncement(owner, id, request.body);
          response.json({ done: true });
          return;
        case 'GET /historial':
          response.json({ actions: await listActions() });
          return;
        default:
          throw new PanelError(404, 'no-existe');
      }
    } catch (error) {
      if (error instanceof PanelError) {
        response.status(error.status).json({ error: error.message });
        return;
      }
      logger.error('Falló el panel', { path: request.path, message: error.message });
      response.status(500).json({ error: 'servidor' });
    }
  },
);

/** PRI-03: apenas se cierra un caso, borra su lugar y sus detalles. */
export const limpiarAlCerrar = onDocumentUpdated(
  { region: 'us-central1', maxInstances: 5, document: 'posts/{postId}', retry: true },
  async ({ data }) => {
    const [before, after] = [data.before.data(), data.after.data()];
    if (before.status === 'en-casa' || after.status !== 'en-casa') return;
    await clearClosedPost(data.after.ref, after);
  },
);

/** PRI-03: cada madrugada borra los avisos, las pistas y los reclamos de los casos con 30 días. */
export const limpiarCasosCerrados = onSchedule(
  { schedule: '0 3 * * *', timeZone: 'America/Bogota', region: 'us-central1', maxInstances: 1 },
  async () => {
    logger.info('Casos cerrados sin teléfonos ni lugares', { cases: await cleanClosedCases() });
    logger.info('Suspensiones terminadas', { accounts: await liftExpired() });
  },
);
