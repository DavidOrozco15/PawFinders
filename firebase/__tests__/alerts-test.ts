import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  GeoPoint,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

import { getCell } from '../../functions/zone.js';

const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');

const ZONE = { latitude: 7.09, longitude: -73.11 };
const settings = (changes = {}) => ({
  source: 'zona',
  location: new GeoPoint(ZONE.latitude, ZONE.longitude),
  cell: getCell(ZONE),
  place: 'Provenza',
  zoneConsentId: 'uno',
  km: 5,
  species: ['perro', 'gato', 'otra'],
  sightings: true,
  reunions: true,
  quiet: true,
  updatedAt: serverTimestamp(),
  ...changes,
});
const withoutZone = {
  source: null,
  location: null,
  cell: null,
  place: '',
  zoneConsentId: null,
};
const consent = () => ({
  version: 1,
  text: 'Autorizo guardar esta zona',
  acceptedAt: serverTimestamp(),
  withdrawnAt: null,
});

describe('reglas de los avisos', () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-pawfinders-zonas',
      firestore: { rules },
    });
  });
  afterAll(() => env.cleanup());
  beforeEach(() => env.clearFirestore());

  const as = (uid: string) => env.authenticatedContext(uid, { email_verified: true }).firestore();
  const seed = (path: string, data: object) =>
    env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), path), data));

  it('PRI-02: una zona solo se guarda con su autorización', async () => {
    const db = as('ana');
    await assertFails(setDoc(doc(db, 'alertSettings/ana'), settings()));
    const batch = writeBatch(db);
    batch.set(doc(db, 'users/ana/zoneConsents/uno'), consent());
    batch.set(doc(db, 'alertSettings/ana'), settings());
    await assertSucceeds(batch.commit());

    // Al retirarla, la zona tiene que borrarse.
    const withdraw = { withdrawnAt: serverTimestamp() };
    await assertSucceeds(updateDoc(doc(db, 'users/ana/zoneConsents/uno'), withdraw));
    await assertFails(setDoc(doc(db, 'alertSettings/ana'), settings()));
    await assertSucceeds(setDoc(doc(db, 'alertSettings/ana'), settings(withoutZone)));
    await assertFails(updateDoc(doc(db, 'users/ana/zoneConsents/uno'), { withdrawnAt: null }));
    await assertFails(deleteDoc(doc(db, 'users/ana/zoneConsents/uno')));
  });

  it('nadie más ve ni cambia la zona de una persona', async () => {
    await seed('alertSettings/ana', settings());
    await assertSucceeds(getDoc(doc(as('ana'), 'alertSettings/ana')));
    await assertFails(getDoc(doc(as('eva'), 'alertSettings/ana')));
    await assertFails(setDoc(doc(as('eva'), 'alertSettings/ana'), settings(withoutZone)));
  });

  it('rechaza ajustes que no existen en la app', async () => {
    const save = (changes: object) =>
      setDoc(doc(as('ana'), 'alertSettings/ana'), settings({ ...withoutZone, ...changes }));
    await assertSucceeds(save({}));
    await assertSucceeds(save({ announcements: false }));
    for (const changes of [
      { km: 11 },
      { km: 0 },
      { species: [] },
      { species: ['loro'] },
      { quiet: 'sí' },
      { announcements: 'no' },
      { place: 'Provenza' },
      { location: new GeoPoint(7, -73) },
      { otro: 1 },
    ]) {
      await assertFails(save(changes));
    }
  });

  it('cada teléfono es de la última cuenta que entró, y nadie puede leerlo', async () => {
    const device = (uid: string) => ({ uid, updatedAt: serverTimestamp() });
    await assertSucceeds(setDoc(doc(as('ana'), 'devices/token'), device('ana')));
    await assertFails(getDoc(doc(as('ana'), 'devices/token')));
    await assertFails(setDoc(doc(as('eva'), 'devices/otro'), device('ana')));
    await assertFails(deleteDoc(doc(as('eva'), 'devices/token')));
    await assertSucceeds(setDoc(doc(as('eva'), 'devices/token'), device('eva')));
    await assertFails(deleteDoc(doc(as('ana'), 'devices/token')));
    await assertSucceeds(deleteDoc(doc(as('eva'), 'devices/token')));
  });

  it('los avisos de cercanía los crea el servidor; la persona solo los abre o los borra', async () => {
    await assertFails(setDoc(doc(as('ana'), 'users/ana/nearby/misu'), { postId: 'misu' }));
    await seed('users/ana/nearby/misu', { postId: 'misu', openedAt: null });
    await assertFails(getDoc(doc(as('eva'), 'users/ana/nearby/misu')));
    const alert = doc(as('ana'), 'users/ana/nearby/misu');
    await assertSucceeds(updateDoc(alert, { openedAt: serverTimestamp() }));
    await assertFails(updateDoc(alert, { postId: 'otro' }));
    await assertSucceeds(deleteDoc(alert));
  });

  it('BUS-04: solo el dueño cambia el radio, de 1 a 10 km, mientras la busca', async () => {
    await seed('posts/milo', { ownerId: 'ana', status: 'perdida' });
    await seed('posts/luna', { ownerId: 'ana', status: 'en-casa' });
    await assertSucceeds(updateDoc(doc(as('ana'), 'posts/milo'), { alertKm: 10 }));
    await assertFails(updateDoc(doc(as('ana'), 'posts/milo'), { alertKm: 11 }));
    await assertFails(updateDoc(doc(as('ana'), 'posts/milo'), { alertKm: 2.5 }));
    await assertFails(updateDoc(doc(as('eva'), 'posts/milo'), { alertKm: 3 }));
    await assertFails(updateDoc(doc(as('ana'), 'posts/luna'), { alertKm: 3 }));
  });
});

/** Las funciones corren en el proyecto de los emuladores, no en uno propio de esta prueba. */
describe('NOT-01: a quién se avisa', () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: 'demo-pawfinders' });
  });
  afterAll(() => env.cleanup());

  const run = async <T>(work: (db: ReturnType<typeof getDb>) => Promise<T>): Promise<T> => {
    let result: T | undefined;
    await env.withSecurityRulesDisabled(async (context) => {
      result = await work(context.firestore());
    });
    return result as T;
  };
  const getDb = () => env.unauthenticatedContext().firestore();
  const save = (path: string, data: object) => run((db) => setDoc(doc(db, path), data));
  const change = (path: string, data: object) => run((db) => updateDoc(doc(db, path), data));
  const readAlert = async (uid: string, postId: string) =>
    (await run((db) => getDoc(doc(db, `users/${uid}/nearby/${postId}`)))).data();
  const until = async (check: () => Promise<boolean>) => {
    for (let i = 0; i < 100; i++) {
      if (await check()) return;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error('No llegó a tiempo');
  };

  const post = (meters: number, changes = {}) => ({
    ownerId: 'zona-dueno',
    status: 'perdida',
    name: 'Misu',
    species: 'gato',
    sex: 'hembra',
    breed: 'Criolla',
    color: 'Gris',
    photoPath: 'posts/zona-dueno/1.jpg',
    place: 'Provenza',
    location: new GeoPoint(ZONE.latitude + meters / 111_320, ZONE.longitude),
    createdAt: Timestamp.now(),
    lostAt: Timestamp.now(),
    ...changes,
  });

  beforeAll(async () => {
    await save('alertSettings/zona-cerca', settings());
    await save('alertSettings/zona-amplia', settings({ km: 10 }));
    await save('alertSettings/zona-perros', settings({ species: ['perro'] }));
    await save('alertSettings/zona-dueno', settings());
    await save('alertSettings/zona-apagada', settings(withoutZone));
  });

  it('avisa dentro de la zona y no avisa lejos, a otra especie ni al dueño', async () => {
    await save('posts/zona-1', post(900));
    await until(async () => Boolean(await readAlert('zona-cerca', 'zona-1')));
    await until(async () => Boolean(await readAlert('zona-amplia', 'zona-1')));
    expect(await readAlert('zona-cerca', 'zona-1')).toMatchObject({
      petName: 'Misu',
      distance: expect.any(Number),
      openedAt: null,
    });
    expect(await readAlert('zona-perros', 'zona-1')).toBeUndefined();
    expect(await readAlert('zona-dueno', 'zona-1')).toBeUndefined();
    expect(await readAlert('zona-apagada', 'zona-1')).toBeUndefined();
  }, 40_000);

  it('al ampliar el radio avisa a quien quedó dentro, y respeta la distancia de cada uno', async () => {
    await save('posts/zona-2', post(8_000));
    // Un reporte posterior que sí llega prueba que el anterior ya se procesó.
    await save('posts/zona-3', post(500));
    await until(async () => Boolean(await readAlert('zona-amplia', 'zona-3')));
    expect(await readAlert('zona-amplia', 'zona-2')).toBeUndefined();
    await change('posts/zona-2', { alertKm: 9 });
    await until(async () => Boolean(await readAlert('zona-amplia', 'zona-2')));
    expect(await readAlert('zona-cerca', 'zona-2')).toBeUndefined();
  }, 40_000);

  it('cuenta que volvió a casa y borra las copias si se elimina el reporte', async () => {
    await save('posts/zona-4', post(300));
    await until(async () => Boolean(await readAlert('zona-cerca', 'zona-4')));
    await change('posts/zona-4', { status: 'en-casa', closedAt: Timestamp.now() });
    await until(async () => Boolean((await readAlert('zona-cerca', 'zona-4'))?.homeAt));
    await run((db) => deleteDoc(doc(db, 'posts/zona-4')));
    await until(async () => !(await readAlert('zona-cerca', 'zona-4')));
  }, 40_000);
});
