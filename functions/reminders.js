import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/scheduler';

import { ASK_DAYS, getFreshness } from './freshness.js';
import { DAY } from './match.js';
import { describeAsk } from './messages.js';
import { sendPush } from './push.js';

/**
 * BUS-07: pregunta a cada dueño si su reporte sigue vigente, y le avisa cuando sale del mapa. Cada pregunta
 * se envía una vez, aunque esto corra varias veces. Devuelve cuántas envió.
 */
export async function askOwners(now = new Date()) {
  const { docs } = await getFirestore()
    .collection('posts')
    .where('status', 'in', ['perdida', 'encontrada'])
    .where('createdAt', '<=', Timestamp.fromMillis(now.getTime() - ASK_DAYS * DAY))
    .orderBy('createdAt', 'desc')
    .select('status', 'ownerId', 'name', 'createdAt', 'updatedAt', 'confirmedAt', 'remindedAt')
    .get();
  const sent = await Promise.all(docs.map((item) => askOwner(item, now)));
  return sent.filter(Boolean).length;
}

async function askOwner(item, now) {
  const post = item.data();
  const { askedAt, offMap } = getFreshness(
    {
      createdAt: post.createdAt.toDate(),
      updatedAt: post.updatedAt?.toDate(),
      confirmedAt: post.confirmedAt?.toDate(),
    },
    now,
  );
  if (!askedAt || (post.remindedAt && post.remindedAt.toDate() >= askedAt)) return false;
  try {
    // Falla si la persona acaba de responder, cerrar o borrar el reporte: ya no hay que preguntarle.
    await item.ref.update(
      { remindedAt: FieldValue.serverTimestamp() },
      { lastUpdateTime: item.updateTime },
    );
  } catch (error) {
    logger.warn('Un reporte cambió mientras se le preguntaba a su dueño', {
      id: item.id,
      message: error.message,
    });
    return false;
  }
  await sendPush(post.ownerId, describeAsk(item.id, post, offMap), post.ownerId);
  return true;
}

/** A las 10 a. m., para no despertar a nadie. */
export const preguntarSiSigue = onSchedule(
  { schedule: '0 10 * * *', timeZone: 'America/Bogota', region: 'us-central1', maxInstances: 1 },
  async () => {
    logger.info('Preguntas de "¿Sigues buscando?"', { sent: await askOwners() });
  },
);
