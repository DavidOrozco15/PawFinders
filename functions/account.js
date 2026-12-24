import { createHash } from 'node:crypto';

import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

import { deleteMessage, deletePhotos, findMessages } from './cleanup.js';

/** La contraseña se tiene que haber escrito hace menos de esto, en segundos. */
const RECENT = 5 * 60;

const ALREADY_EXISTS = 6;

/** Cuenta que pide el borrado, o `null` si la sesión no sirve o la contraseña no es reciente. */
export async function readRequester(authorization = '') {
  const [, token] = authorization.match(/^Bearer (.+)$/) ?? [];
  if (!token) return null;
  try {
    const session = await getAuth().verifyIdToken(token);
    return Date.now() / 1000 - session.auth_time < RECENT ? session : null;
  } catch {
    return null;
  }
}

/**
 * La ley pide poder demostrar que la persona autorizó el uso de sus datos. Se guarda qué aceptó y cuándo,
 * sin su nombre, su correo ni su teléfono: la huella solo permite reconocer un correo que ya se tenga.
 */
async function keepProof(uid, email, from) {
  const db = getFirestore();
  const read = async (name, fields) => {
    const { docs } = await db.collection(`users/${uid}/${name}`).get();
    return docs.map((item) => Object.fromEntries(fields.map((key) => [key, item.get(key)])));
  };
  const given = ['version', 'text', 'acceptedAt'];
  const [consents, phoneShares, zoneConsents] = await Promise.all([
    read('consents', ['type', ...given]),
    read('phoneShares', [...given, 'withdrawnAt']),
    read('zoneConsents', [...given, 'withdrawnAt']),
  ]);
  try {
    // `create` conserva la primera: al repetir un borrado a medias, los permisos ya pueden no estar.
    await db.doc(`deletedAccounts/${uid}`).create({
      emailHash: createHash('sha256').update(email.toLowerCase()).digest('hex'),
      from,
      deletedAt: FieldValue.serverTimestamp(),
      consents,
      phoneShares,
      zoneConsents,
    });
  } catch (error) {
    if (error.code !== ALREADY_EXISTS) throw error;
  }
}

/** Sus mensajes de "Escríbenos", con la nota y el estado de cada uno. */
async function deleteComplaints(uid) {
  const db = getFirestore();
  const { docs } = await db.collection('complaints').where('uid', '==', uid).get();
  await Promise.all(
    docs.flatMap((item) => [item.ref.delete(), db.doc(`cases/mensaje_${item.id}`).delete()]),
  );
}

/**
 * PER-04: borra todo lo de una cuenta. Se puede repetir si algo falla: la cuenta se borra de última, así
 * que la persona puede volver a pedirlo. `from` es `app`, `web` o `panel`.
 */
export async function deleteAccount({ uid, email = '' }, from) {
  const db = getFirestore();
  await keepProof(uid, email, from);

  const [posts, devices, ...messages] = await Promise.all([
    db.collection('posts').where('ownerId', '==', uid).get(),
    db.collection('devices').where('uid', '==', uid).get(),
    ...['ownerId', 'finderId', 'spotterId', 'keeperId', 'claimantId'].map((field) =>
      findMessages(field, uid),
    ),
  ]);
  await Promise.all([
    ...messages.flat().map(deleteMessage),
    // Al borrar cada publicación, otra función borra las copias que recibieron los vecinos.
    ...posts.docs.map((post) => post.ref.delete()),
    ...devices.docs.map((device) => device.ref.delete()),
    db.doc(`alertSettings/${uid}`).delete(),
    deleteComplaints(uid),
    db.doc(`suspensions/${uid}`).delete(),
    db.doc(`userNotes/${uid}`).delete(),
  ]);
  // Lo que haya quedado suelto en sus carpetas.
  await Promise.all(
    ['users', 'posts', 'notices', 'sightings', 'claims'].map((folder) =>
      deletePhotos(`${folder}/${uid}`),
    ),
  );
  await db.recursiveDelete(db.doc(`users/${uid}`));
  await getAuth()
    .deleteUser(uid)
    .catch((error) => {
      if (error.code !== 'auth/user-not-found') throw error;
    });
}
