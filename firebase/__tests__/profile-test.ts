import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getBytes, listAll, ref, uploadBytes } from 'firebase/storage';

const readRules = (name: string) => readFileSync(join(__dirname, '..', name), 'utf8');

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    // Otro proyecto: las pruebas de Firestore corren en paralelo y limpian sus datos.
    projectId: 'demo-pawfinders-perfil',
    firestore: { rules: readRules('firestore.rules') },
  });
});

beforeEach(() => env.clearFirestore());
afterAll(async () => {
  await env.clearStorage();
  await env.cleanup();
});

const ana = () => env.authenticatedContext('ana', { email_verified: true });
const strangers = () => [
  env.authenticatedContext('luis', { email_verified: true }),
  env.authenticatedContext('ana', { email_verified: false }),
  env.unauthenticatedContext(),
];

const profile = (changes = {}) => ({
  name: 'Ana',
  photoPath: 'users/ana/profile/1.jpg',
  updatedAt: serverTimestamp(),
  ...changes,
});
const contact = (changes = {}) => ({
  phone: '3005550142',
  updatedAt: serverTimestamp(),
  ...changes,
});
const pet = (changes = {}) => ({
  name: 'Milo',
  species: 'gato',
  breed: '',
  color: 'Naranja',
  sex: null,
  birthYear: 2023,
  marks: '',
  microchip: '',
  neutered: null,
  allergies: '',
  secretSign: 'Lunar en la pata',
  photoPath: null,
  updatedAt: serverTimestamp(),
  ...changes,
});

const PROFILE = 'users/ana';
const CONTACT = 'users/ana/private/contact';
const BIRTH = 'users/ana/private/birth';
const PET = 'users/ana/pets/milo';

describe.each([
  ['el perfil', PROFILE, profile],
  ['el teléfono', CONTACT, contact],
  ['una mascota', PET, pet],
])('%s', (_, path, data) => {
  it('su dueña lo crea, lo cambia y lo lee', async () => {
    const db = ana().firestore();
    await assertSucceeds(setDoc(doc(db, path), data()));
    await assertSucceeds(setDoc(doc(db, path), data()));
    await assertSucceeds(getDoc(doc(db, path)));
  });

  it('nadie más lo lee, lo cambia ni lo borra', async () => {
    await setDoc(doc(ana().firestore(), path), data());
    for (const context of strangers()) {
      const db = context.firestore();
      await assertFails(getDoc(doc(db, path)));
      await assertFails(setDoc(doc(db, path), data()));
      await assertFails(deleteDoc(doc(db, path)));
    }
  });

  it('rechaza campos de más y fechas inventadas', async () => {
    const db = ana().firestore();
    await assertFails(setDoc(doc(db, path), data({ extra: 1 })));
    await assertFails(setDoc(doc(db, path), data({ updatedAt: Timestamp.fromMillis(0) })));
  });
});

it('una ficha guarda hasta 4 fotos', async () => {
  const morePhotos = [2, 3, 4].map((name) => `${PET}/${name}.jpg`);
  await assertSucceeds(setDoc(doc(ana().firestore(), PET), pet({ morePhotos })));
});

it('su dueña borra las fichas, pero no el teléfono, y lista solo sus mascotas', async () => {
  const db = ana().firestore();
  await setDoc(doc(db, CONTACT), contact());
  await setDoc(doc(db, PET), pet());
  await assertSucceeds(getDocs(collection(db, 'users/ana/pets')));
  await assertFails(getDocs(collection(strangers()[0].firestore(), 'users/ana/pets')));
  await assertFails(deleteDoc(doc(db, CONTACT)));
  await assertSucceeds(deleteDoc(doc(db, PET)));
});

it.each([
  ['un nombre vacío', PROFILE, profile({ name: '' })],
  ['un teléfono dentro del perfil', PROFILE, profile({ phone: '3005550142' })],
  ['la foto de otra persona', PROFILE, profile({ photoPath: 'users/luis/profile/1.jpg' })],
  ['un teléfono incompleto', CONTACT, contact({ phone: '300' })],
  ['una mascota sin nombre', PET, pet({ name: '' })],
  ['una especie desconocida', PET, pet({ species: 'dragón' })],
  ['un microchip con letras', PET, pet({ microchip: 'ABC123456789' })],
  ['un año en texto', PET, pet({ birthYear: '2023' })],
  ['una seña demasiado larga', PET, pet({ secretSign: 'a'.repeat(301) })],
  ['la foto de otra mascota', PET, pet({ photoPath: 'users/ana/pets/canela/1.jpg' })],
  ['más de 4 fotos', PET, pet({ morePhotos: [2, 3, 4, 5].map((name) => `${PET}/${name}.jpg`) })],
  ['otra foto de otra mascota', PET, pet({ morePhotos: ['users/ana/pets/canela/2.jpg'] })],
])('rechaza %s', async (_, path, data) => {
  await assertFails(setDoc(doc(ana().firestore(), path), data));
});

describe('los datos del registro', () => {
  const unconfirmed = () => env.authenticatedContext('ana', { email_verified: false });
  /** Fecha de quien hoy cumple `years` años en Colombia, movida `days` días. */
  const bornAgo = (years: number, days = 0) => {
    const today = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const date = Date.UTC(
      today.getUTCFullYear() - years,
      today.getUTCMonth(),
      today.getUTCDate() + days,
    );
    return new Date(date).toISOString().slice(0, 10);
  };
  const birth = (date: string) => ({ date, updatedAt: serverTimestamp() });
  const save = (context = ana(), date = '1990-08-25', paths = [PROFILE, CONTACT, BIRTH]) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    const data: Record<string, object> = {
      [PROFILE]: profile(),
      [CONTACT]: contact(),
      [BIRTH]: birth(date),
    };
    for (const path of paths) batch.set(doc(db, path), data[path]);
    return batch.commit();
  };

  it('una cuenta nueva los guarda sin confirmar el correo, una sola vez', async () => {
    await assertSucceeds(save(unconfirmed()));
    await assertSucceeds(getDoc(doc(unconfirmed().firestore(), BIRTH)));
    await assertFails(save(unconfirmed()));
    await assertSucceeds(save());
  });

  it('nadie más los guarda, los lee ni los borra', async () => {
    const [luis, , visitor] = strangers();
    for (const context of [luis, visitor]) await assertFails(save(context));
    await save();
    for (const context of [luis, visitor]) {
      await assertFails(getDoc(doc(context.firestore(), BIRTH)));
    }
    await assertFails(deleteDoc(doc(ana().firestore(), BIRTH)));
  });

  it('la fecha no se guarda sin el nombre y el teléfono', async () => {
    await assertFails(save(ana(), undefined, [BIRTH]));
    await assertFails(save(ana(), undefined, [PROFILE, BIRTH]));
    await assertFails(save(ana(), undefined, [CONTACT, BIRTH]));
  });

  it('acepta a quien cumple 18 años hoy y rechaza a quien los cumple mañana', async () => {
    await assertFails(save(ana(), bornAgo(18, 1)));
    await assertSucceeds(save(ana(), bornAgo(18)));
    // Tampoco al corregirla.
    await assertFails(save(ana(), bornAgo(17)));
  });

  it.each(['25/08/1990', '1990-13-01', '1990-08-32', '1890-08-25', ''])(
    'rechaza la fecha "%s"',
    async (date) => {
      await assertFails(save(ana(), date));
    },
  );
});

describe.each(['users/ana/profile', 'users/ana/pets/milo'])('las fotos de %s', (folder) => {
  const jpg = { contentType: 'image/jpeg' };
  const small = new Uint8Array(10);

  beforeEach(() => env.clearStorage());

  it('las sube, las ve y las borra solo su dueña', async () => {
    const path = `${folder}/1.jpg`;
    const storage = ana().storage();
    await assertSucceeds(uploadBytes(ref(storage, path), small, jpg));
    await assertSucceeds(getBytes(ref(storage, path)));
    for (const context of strangers()) {
      await assertFails(getBytes(ref(context.storage(), path)));
      await assertFails(listAll(ref(context.storage(), folder)));
      await assertFails(uploadBytes(ref(context.storage(), `${folder}/2.jpg`), small, jpg));
      await assertFails(deleteObject(ref(context.storage(), path)));
    }
    await assertSucceeds(deleteObject(ref(storage, path)));
  });

  it('rechaza otros tipos de archivo, más de 5 MB y reemplazar una foto', async () => {
    const storage = ana().storage();
    const upload = (name: string, data: Uint8Array, contentType: string) =>
      uploadBytes(ref(storage, `${folder}/${name}`), data, { contentType });
    await assertSucceeds(upload('1.png', small, 'image/png'));
    await assertFails(upload('1.png', small, 'image/png'));
    await assertFails(upload('2.gif', small, 'image/gif'));
    await assertFails(upload('3.pdf', small, 'application/pdf'));
    await assertFails(upload('4.jpg', new Uint8Array(5 * 1024 * 1024), 'image/jpeg'));
  });
});
