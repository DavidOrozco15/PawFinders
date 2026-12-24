import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { logger } from 'firebase-functions';
import { onRequest } from 'firebase-functions/https';

import { renderClosed, renderError, renderMissing, renderPost } from './page.js';

initializeApp();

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
  return { host, origin: `${isEmulator ? 'http' : 'https'}://${host}` };
}

/** En pruebas la app vive en Expo Go, que corre en el mismo computador que esta página. */
const getAppLink = (id, host) =>
  isEmulator
    ? `exp://${host.split(':')[0]}:8081/--/publicacion/${id}`
    : `pawfinders://publicacion/${id}`;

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
      if (!post) response.status(404).send(renderMissing());
      else if (post.status === 'en-casa')
        response.status(photo ? 404 : 200).send(renderClosed(post));
      else if (photo) await sendPhoto(response, post);
      else {
        const { host, origin } = getOrigin(request);
        const url = `${origin}/p/${id}`;
        // Al cambiar la foto cambia la dirección, y nadie sigue viendo la anterior.
        const version = post.photoPath.split('/').pop().replace(/\W/g, '');
        response.send(
          renderPost(post, {
            url,
            photoUrl: `${url}/foto?v=${version}`,
            links: { app: getAppLink(id, host), store: STORE_URL },
          }),
        );
      }
    } catch (error) {
      logger.error('No se pudo mostrar la publicación', { id, error });
      response.set('Cache-Control', 'no-store').status(500).send(renderError());
    }
  },
);
