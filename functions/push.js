import { existsSync, readFileSync } from 'node:fs';

import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { logger } from 'firebase-functions';

const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true';
/** Clave del proyecto de Firebase que envía las notificaciones de prueba. No se sube a GitHub. */
const KEY_FILE = new URL('../claves/notificaciones.json', import.meta.url);
const TEST_APP = 'notificaciones';

/**
 * Los emuladores no envían notificaciones: con la clave de prueba salen por un proyecto real. Los
 * datos siguen en el computador. Devuelve `null` si no hay clave.
 */
function getSender() {
  if (!isEmulator) return getMessaging();
  if (getApps().some(({ name }) => name === TEST_APP)) return getMessaging(getApp(TEST_APP));
  if (!existsSync(KEY_FILE)) return null;
  const key = JSON.parse(readFileSync(KEY_FILE, 'utf8'));
  return getMessaging(
    initializeApp({ credential: cert(key), projectId: key.project_id }, TEST_APP),
  );
}

/**
 * Lleva los textos en `data` y no en `notification`: así la muestra siempre expo-notifications, que
 * recuerda qué se tocó aunque la app estuviera cerrada. `message` es el texto y `body`, los datos.
 */
export const buildMessage = (token, { title, message, path, channel }) => ({
  token,
  data: { title, message, channelId: channel, color: '#0E6B64', body: JSON.stringify({ path }) },
  android: { priority: channel === 'noche' ? 'normal' : 'high', ttl: 24 * 60 * 60 * 1000 },
});

/** El teléfono desinstaló la app o cambió de dirección. */
const isGone = (error) => error?.code === 'messaging/registration-token-not-registered';

/** CON-08: `uid` bloqueó a `other`. */
export const isBlocked = async (uid, other) =>
  (await getFirestore().doc(`users/${uid}/blocks/${other}`).get()).exists;

/** Envía a esos teléfonos y olvida los que ya no existen. Devuelve a cuántos les llegó. */
async function sendToDevices(sender, devices, message) {
  const { responses } = await sender.sendEach(devices.map(({ id }) => buildMessage(id, message)));
  await Promise.all(
    responses.map(({ error }, index) => isGone(error) && devices[index].ref.delete()),
  );
  const errors = responses.flatMap(({ error }) => (error && !isGone(error) ? [error.code] : []));
  if (errors.length > 0) logger.error('No se pudo enviar una notificación', { errors });
  return responses.filter(({ success }) => success).length;
}

/** Lo más que Firebase recibe en un envío. */
const PAGE = 500;

/**
 * Envía una notificación a los teléfonos de todas las cuentas, menos las de `skipped`. Si una parte falla,
 * sigue con las demás. Devuelve a cuántos teléfonos les llegó.
 */
export async function sendToAll(message, skipped) {
  const sender = getSender();
  let [sent, targets, last] = [0, 0, null];
  do {
    const query = getFirestore().collection('devices').orderBy('__name__').limit(PAGE);
    const { docs } = await (last ? query.startAfter(last) : query).get();
    const devices = docs.filter((item) => !skipped.has(item.get('uid')));
    targets += devices.length;
    if (sender && devices.length > 0) {
      try {
        sent += await sendToDevices(sender, devices, message);
      } catch (error) {
        logger.error('No se pudo enviar una parte de un anuncio', { message: error.message });
      }
    }
    last = docs.length === PAGE ? docs.at(-1) : null;
  } while (last);
  if (isEmulator) {
    const result = sender
      ? `enviada a ${sent} de ${targets} teléfono(s)`
      : `${targets} teléfono(s) por avisar, pero falta la clave en claves/notificaciones.json`;
    logger.info(`Notificación "${message.title}" (${message.channel}): ${result}`);
  }
  return sent;
}

/**
 * Envía una notificación a todos los teléfonos de una persona. Si falla, no detiene lo demás. `from` es
 * quien la causó: si la persona lo bloqueó, no le llega.
 */
export async function sendPush(uid, message, from) {
  // En la terminal de pruebas se ve qué se envió, también sin clave o sin teléfono.
  const report = (result) => {
    if (isEmulator) logger.info(`Notificación "${message.title}" (${message.channel}): ${result}`);
  };
  try {
    if (await isBlocked(uid, from)) return report('esa cuenta bloqueó a quien la causó');
    const devices = await getFirestore().collection('devices').where('uid', '==', uid).get();
    if (devices.empty) return report('esa cuenta no tiene un teléfono con avisos activos');
    const sender = getSender();
    if (!sender) return report('falta la clave en claves/notificaciones.json');
    report(`enviada a ${await sendToDevices(sender, devices.docs, message)} teléfono(s)`);
  } catch (error) {
    logger.error('No se pudo enviar una notificación', { message: error.message });
  }
}
