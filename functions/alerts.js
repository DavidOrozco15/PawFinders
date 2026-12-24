import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import {
  onDocumentCreated,
  onDocumentDeleted,
  onDocumentUpdated,
} from 'firebase-functions/firestore';

import {
  describeClaim,
  describeClaimChange,
  describeNearby,
  describeNotice,
  describeNoticeChange,
  describeReunion,
  describeSighting,
} from './messages.js';
import { isBlocked, sendPush } from './push.js';
import { DEFAULT_KM, getCellsAround, getDistance, isNight } from './zone.js';

const options = { region: 'us-central1', maxInstances: 5 };

/** NOT-03: de noche, lo que no es sobre la mascota propia llega sin sonido ni vibración. */
const quietAtNight = (message, settings, moment) =>
  settings.quiet && isNight(moment) ? { ...message, channel: 'noche' } : message;

const ALREADY_EXISTS = 6;

/**
 * NOT-01 y BUS-04: avisa a quienes eligieron una zona que alcanza el reporte. Cada persona recibe uno
 * solo por reporte: su copia en `nearby` lo impide y es la que se ve en la pestaña Avisos.
 */
async function alertNearby(id, post, moment) {
  if (post.status !== 'perdida') return;
  const db = getFirestore();
  const reach = post.alertKm ?? DEFAULT_KM;
  const zones = await db
    .collection('alertSettings')
    .where('cell', 'in', getCellsAround(post.location))
    .get();
  await Promise.all(
    zones.docs.map(async (zone) => {
      const settings = zone.data();
      if (zone.id === post.ownerId || !settings.species.includes(post.species)) return;
      const distance = getDistance(settings.location, post.location);
      if (distance > Math.min(settings.km, reach) * 1000) return;
      if (await isBlocked(zone.id, post.ownerId)) return;
      try {
        await db.doc(`users/${zone.id}/nearby/${id}`).create({
          postId: id,
          ownerId: post.ownerId,
          petName: post.name,
          species: post.species,
          sex: post.sex,
          breed: post.breed,
          color: post.color,
          photoPath: post.photoPath,
          distance: Math.round(distance),
          createdAt: FieldValue.serverTimestamp(),
          openedAt: null,
          homeAt: null,
        });
      } catch (error) {
        if (error.code === ALREADY_EXISTS) return;
        throw error;
      }
      await sendPush(
        zone.id,
        quietAtNight(describeNearby(id, post, distance), settings, moment),
        post.ownerId,
      );
    }),
  );
}

const findAlerted = (id) =>
  getFirestore().collectionGroup('nearby').where('postId', '==', id).get();

/** La mascota volvió: lo anota en cada aviso y se lo cuenta a quienes quieren saberlo. */
async function alertReunion(id, ownerId, moment) {
  const alerted = await findAlerted(id);
  await Promise.all(
    alerted.docs.map(async (item) => {
      if (item.data().homeAt) return;
      const uid = item.ref.parent.parent.id;
      if (await isBlocked(uid, ownerId)) return;
      const settings = (await getFirestore().doc(`alertSettings/${uid}`).get()).data();
      const wanted = Boolean(settings?.cell && settings.reunions);
      await item.ref.update({
        homeAt: FieldValue.serverTimestamp(),
        ...(wanted && { openedAt: null }),
      });
      if (!wanted) return;
      await sendPush(
        uid,
        quietAtNight(describeReunion(id, item.data()), settings, moment),
        ownerId,
      );
    }),
  );
}

export const avisarPublicacion = onDocumentCreated(
  { ...options, document: 'posts/{postId}' },
  async ({ params, data }) => {
    const post = data.data();
    await alertNearby(params.postId, post, post.createdAt.toDate());
  },
);

export const avisarCambioPublicacion = onDocumentUpdated(
  { ...options, document: 'posts/{postId}' },
  async ({ params, data }) => {
    const [before, after] = [data.before.data(), data.after.data()];
    if (before.status !== 'en-casa' && after.status === 'en-casa') {
      await alertReunion(params.postId, after.ownerId, new Date());
    } else if ((after.alertKm ?? DEFAULT_KM) > (before.alertKm ?? DEFAULT_KM)) {
      await alertNearby(params.postId, after, new Date());
    }
  },
);

/** PUB-06: al borrar un reporte también se borran las copias que recibieron los demás. */
export const borrarAvisosPublicacion = onDocumentDeleted(
  { ...options, document: 'posts/{postId}' },
  async ({ params }) => {
    const alerted = await findAlerted(params.postId);
    await Promise.all(alerted.docs.map((item) => item.ref.delete()));
  },
);

export const avisarAviso = onDocumentCreated(
  { ...options, document: 'notices/{noticeId}' },
  async ({ data }) => {
    const notice = data.data();
    await sendPush(notice.ownerId, describeNotice(notice), notice.finderId);
  },
);

export const avisarCambioAviso = onDocumentUpdated(
  { ...options, document: 'notices/{noticeId}' },
  async ({ params, data }) => {
    const changes = describeNoticeChange(params.noticeId, data.before.data(), data.after.data());
    const { ownerId, finderId } = data.after.data();
    await Promise.all(
      changes.map(({ to, message }) => sendPush(to, message, to === ownerId ? finderId : ownerId)),
    );
  },
);

export const avisarPista = onDocumentCreated(
  { ...options, document: 'sightings/{sightingId}' },
  async ({ data }) => {
    const sighting = data.data();
    const settings = await getFirestore().doc(`alertSettings/${sighting.ownerId}`).get();
    if (settings.data()?.sightings === false) return;
    await sendPush(sighting.ownerId, describeSighting(sighting), sighting.spotterId);
  },
);

export const avisarReclamo = onDocumentCreated(
  { ...options, document: 'claims/{claimId}' },
  async ({ data }) => {
    const claim = data.data();
    await sendPush(claim.keeperId, describeClaim(claim), claim.claimantId);
  },
);

export const avisarCambioReclamo = onDocumentUpdated(
  { ...options, document: 'claims/{claimId}' },
  async ({ params, data }) => {
    const after = data.after.data();
    const message = describeClaimChange(params.claimId, data.before.data(), after);
    if (message) await sendPush(after.claimantId, message, after.keeperId);
  },
);
