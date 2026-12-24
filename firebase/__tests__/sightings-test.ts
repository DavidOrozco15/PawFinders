import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  GeoPoint,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getBytes, listAll, ref, uploadBytes } from 'firebase/storage';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pawfinders-pistas',
    firestore: { rules: readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8') },
  });
});
afterAll(async () => {
  await env.clearStorage();
  await env.cleanup();
});

/** Ana busca a Milo, Luis lo vio y Eva no tiene nada que ver. */
const ana = () => env.authenticatedContext('ana', { email_verified: true });
const luis = () => env.authenticatedContext('luis', { email_verified: true });
const eva = () => env.authenticatedContext('eva', { email_verified: true });
const outsiders = () => [
  eva(),
  env.authenticatedContext('luis', { email_verified: false }),
  env.authenticatedContext('ana', { email_verified: false }),
  env.unauthenticatedContext(),
];

const MINUTE = 60 * 1000;
const minutesAgo = (minutes: number) => Timestamp.fromMillis(Date.now() - minutes * MINUTE);
const LIMIT = 'users/luis/limits/sightings';
const SIGHTING = 'sightings/uno';

const seed = (path: string, data: object) =>
  env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), path), data));

const seedPost = (id: string, changes = {}) =>
  seed(`posts/${id}`, { ownerId: 'ana', name: 'Milo', status: 'perdida', ...changes });

beforeEach(async () => {
  await env.clearFirestore();
  await seedPost('milo');
});

const sighting = (changes = {}) => ({
  postId: 'milo',
  petName: 'Milo',
  ownerId: 'ana',
  spotterId: 'luis',
  location: new GeoPoint(7.12, -73.11),
  place: 'Calle 48 # 23-45',
  seenAt: minutesAgo(60),
  direction: 'sur',
  note: 'Iba rápido',
  createdAt: serverTimestamp(),
  openedAt: null,
  ...changes,
});

type SendOptions = { changes?: object; limit?: object; context?: RulesTestContext };

/** Envía como la app: la pista y su anotación en el límite, juntas. */
async function send(id = 'uno', { changes, limit, context }: SendOptions = {}) {
  const db = (context ?? luis()).firestore();
  const count = (await getDoc(doc(luis().firestore(), LIMIT))).data()?.count ?? 0;
  const batch = writeBatch(db);
  batch.set(doc(db, `sightings/${id}`), sighting(changes));
  batch.set(doc(db, LIMIT), {
    sightingId: id,
    last: serverTimestamp(),
    count: count + 1,
    ...limit,
  });
  return batch.commit();
}

describe('enviar una pista', () => {
  it('la envía quien vio a la mascota, varias veces y sin saber hacia dónde iba', async () => {
    await assertSucceeds(send());
    await assertSucceeds(send('dos', { changes: { direction: null, note: '', place: '' } }));
  });

  it('puede llevar una foto o ninguna', async () => {
    await assertSucceeds(send('uno', { changes: { photoPath: 'sightings/ana/luis/uno/1.jpg' } }));
    await assertSucceeds(send('dos', { changes: { photoPath: null } }));
  });

  it.each([
    ['a nombre de otra persona', { spotterId: 'eva' }],
    ['para quien no es el dueño', { ownerId: 'eva' }],
    ['con otro nombre de la mascota', { petName: 'Llámame' }],
    ['sin un punto en el mapa', { location: null }],
    ['con un teléfono en la nota', { note: 'Llámame al 300 555 01-42' }],
    ['con un teléfono en el lugar', { place: '3005550142' }],
    ['con una nota muy larga', { note: 'a'.repeat(301) }],
    ['con una hora que no ha llegado', { seenAt: minutesAgo(-60) }],
    ['sin la hora', { seenAt: null }],
    ['con una dirección inventada', { direction: 'arriba' }],
    ['con otra fecha de envío', { createdAt: minutesAgo(60) }],
    ['ya vista', { openedAt: serverTimestamp() }],
    ['con el nombre de quien la envía', { spotterName: 'Luis' }],
    ['con una foto de otra carpeta', { photoPath: 'sightings/ana/eva/uno/1.jpg' }],
    ['con la foto de otra pista', { photoPath: 'sightings/ana/luis/dos/1.jpg' }],
  ])('rechaza una pista %s', async (_, changes) => {
    await assertFails(send('uno', { changes }));
  });

  it('no se envía de un reporte propio, cerrado o que no existe', async () => {
    await seedPost('propio', { ownerId: 'luis' });
    await assertFails(send('uno', { changes: { postId: 'propio', ownerId: 'luis' } }));
    await seedPost('cerrado', { status: 'en-casa' });
    await assertFails(send('uno', { changes: { postId: 'cerrado' } }));
    await assertFails(send('uno', { changes: { postId: 'inventado' } }));
  });

  it('no se envía sin el correo confirmado ni por otra persona', async () => {
    for (const context of outsiders()) await assertFails(send('uno', { context }));
  });
});

describe('límite de 10 al día', () => {
  it('rechaza la número 11, aunque se elimine otra', async () => {
    for (let index = 1; index <= 10; index++) await assertSucceeds(send(`${index}`));
    await assertFails(send('11'));
    await assertSucceeds(deleteDoc(doc(luis().firestore(), 'sightings/1')));
    await assertFails(send('11'));
    await assertFails(send('11', { limit: { count: 1 } }));
  });

  it('empieza otra vez al día siguiente', async () => {
    await seed(LIMIT, { sightingId: 'vieja', last: minutesAgo(24 * 60), count: 10 });
    await assertFails(send());
    await assertSucceeds(send('uno', { limit: { count: 1 } }));
  });

  it('no se puede enviar sin anotarla, ni borrar o falsear la anotación', async () => {
    const db = luis().firestore();
    await assertFails(setDoc(doc(db, SIGHTING), sighting()));
    await assertSucceeds(send());
    await assertFails(setDoc(doc(db, 'sightings/dos'), sighting()));
    await assertFails(send('dos', { limit: { count: 1 } }));
    await assertFails(send('dos', { limit: { last: minutesAgo(48 * 60) } }));
    await assertFails(deleteDoc(doc(db, LIMIT)));
    await assertFails(getDoc(doc(ana().firestore(), LIMIT)));
  });
});

describe('quién ve una pista', () => {
  beforeEach(() => assertSucceeds(send()));

  it('solo quien la envió y el dueño', async () => {
    for (const context of [ana(), luis()]) {
      await assertSucceeds(getDoc(doc(context.firestore(), SIGHTING)));
    }
    for (const context of outsiders()) {
      await assertFails(getDoc(doc(context.firestore(), SIGHTING)));
    }
  });

  it('cada quien lista solo las suyas', async () => {
    const list = (context: RulesTestContext, field: string, value: string) =>
      getDocs(query(collection(context.firestore(), 'sightings'), where(field, '==', value)));
    expect((await assertSucceeds(list(ana(), 'ownerId', 'ana'))).size).toBe(1);
    expect((await assertSucceeds(list(luis(), 'spotterId', 'luis'))).size).toBe(1);
    for (const context of outsiders()) await assertFails(list(context, 'ownerId', 'ana'));
    await assertFails(list(eva(), 'postId', 'milo'));
    await assertFails(getDocs(collection(ana().firestore(), 'sightings')));
  });

  it('la eliminan quien la envió o el dueño, y nadie más', async () => {
    for (const context of outsiders()) {
      await assertFails(deleteDoc(doc(context.firestore(), SIGHTING)));
    }
    await assertSucceeds(deleteDoc(doc(luis().firestore(), SIGHTING)));
    await seed(SIGHTING, sighting());
    await assertSucceeds(deleteDoc(doc(ana().firestore(), SIGHTING)));
  });
});

it('el dueño la marca como vista una sola vez y nadie la cambia', async () => {
  await assertSucceeds(send());
  const owner = doc(ana().firestore(), SIGHTING);
  const spotter = doc(luis().firestore(), SIGHTING);
  await assertFails(updateDoc(spotter, { openedAt: serverTimestamp() }));
  await assertFails(updateDoc(spotter, { note: 'Otra' }));
  await assertFails(updateDoc(owner, { note: 'Otra' }));
  await assertFails(updateDoc(owner, { openedAt: minutesAgo(60) }));
  await assertSucceeds(updateDoc(owner, { openedAt: serverTimestamp() }));
  await assertFails(updateDoc(owner, { openedAt: serverTimestamp() }));
});

it('la foto la sube quien envía la pista y solo la ven esa persona y el dueño', async () => {
  const jpg = { contentType: 'image/jpeg' };
  const small = new Uint8Array(10);
  const path = 'sightings/ana/luis/uno/1.jpg';
  for (const context of [ana(), ...outsiders()]) {
    await assertFails(uploadBytes(ref(context.storage(), path), small, jpg));
  }
  await assertSucceeds(uploadBytes(ref(luis().storage(), path), small, jpg));
  for (const context of [ana(), luis()]) {
    await assertSucceeds(getBytes(ref(context.storage(), path)));
  }
  for (const context of outsiders()) {
    await assertFails(getBytes(ref(context.storage(), path)));
    await assertFails(deleteObject(ref(context.storage(), path)));
  }
  await assertFails(listAll(ref(ana().storage(), 'sightings/ana')));
  await assertSucceeds(deleteObject(ref(ana().storage(), path)));
});
