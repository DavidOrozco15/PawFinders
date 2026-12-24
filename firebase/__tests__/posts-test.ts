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
  deleteField,
  doc,
  getDoc,
  getDocs,
  GeoPoint,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getBytes, listAll, ref, uploadBytes } from 'firebase/storage';

const readRules = (name: string) => readFileSync(join(__dirname, '..', name), 'utf8');

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pawfinders-publicaciones',
    firestore: { rules: readRules('firestore.rules') },
  });
});

beforeEach(() => env.clearFirestore());
afterAll(async () => {
  await env.clearStorage();
  await env.cleanup();
});

const ana = () => env.authenticatedContext('ana', { email_verified: true });
const luis = () => env.authenticatedContext('luis', { email_verified: true });
const unconfirmed = () => [
  env.authenticatedContext('ana', { email_verified: false }),
  env.unauthenticatedContext(),
];

const LIMIT = 'users/ana/limits/posts';
const HOUR = 60 * 60 * 1000;
const hoursAgo = (hours: number) => Timestamp.fromMillis(Date.now() - hours * HOUR);

const post = (id: string, changes = {}) => ({
  ownerId: 'ana',
  petId: 'milo',
  status: 'perdida',
  name: 'Milo',
  species: 'gato',
  breed: 'Criollo',
  color: 'Naranja',
  sex: 'macho',
  photoPath: `posts/ana/${id}/1.jpg`,
  location: new GeoPoint(7.12, -73.11),
  place: 'Calle 105 # 23-45, Provenza',
  lostAt: hoursAgo(2),
  description: 'Collar verde.\nResponde a su nombre.',
  behavior: 'asustadiza',
  createdAt: serverTimestamp(),
  ...changes,
});

/** Publica como la app: el reporte y su anotación en el límite, juntos. */
async function publish(id: string, changes = {}, limitChanges = {}, context = ana()) {
  const db = context.firestore();
  const limit = (await getDoc(doc(db, LIMIT))).data();
  const batch = writeBatch(db);
  batch.set(doc(db, 'posts', id), post(id, changes));
  batch.set(doc(db, LIMIT), {
    postId: id,
    last: serverTimestamp(),
    previous: limit?.last ?? null,
    ...limitChanges,
  });
  return batch.commit();
}

const seedLimit = (last: Timestamp, previous: Timestamp | null) =>
  env.withSecurityRulesDisabled((context) =>
    setDoc(doc(context.firestore(), LIMIT), { postId: 'vieja', last, previous }),
  );

describe('quién ve una publicación', () => {
  beforeEach(async () => {
    await assertSucceeds(publish('uno'));
  });

  it('la ve cualquier cuenta con el correo confirmado', async () => {
    const db = luis().firestore();
    await assertSucceeds(getDoc(doc(db, 'posts/uno')));
    await assertSucceeds(
      getDocs(
        query(
          collection(db, 'posts'),
          where('ownerId', '==', 'ana'),
          where('status', '==', 'perdida'),
        ),
      ),
    );
    for (const context of unconfirmed()) {
      await assertFails(getDoc(doc(context.firestore(), 'posts/uno')));
    }
  });
});

describe('mapa', () => {
  const active = (context = luis()) =>
    getDocs(
      query(
        collection(context.firestore(), 'posts'),
        where('status', 'in', ['perdida', 'encontrada']),
        orderBy('createdAt', 'desc'),
        limit(300),
      ),
    );

  it('trae los reportes activos de todos y deja de traer el que se cierra', async () => {
    await assertSucceeds(publish('uno'));
    expect((await assertSucceeds(active())).size).toBe(1);
    await assertSucceeds(
      updateDoc(doc(ana().firestore(), 'posts/uno'), {
        status: 'en-casa',
        closedAt: serverTimestamp(),
        returnedBy: null,
      }),
    );
    expect((await active()).size).toBe(0);
    for (const context of unconfirmed()) await assertFails(active(context));
  });

  it('nadie publica una encontrada sin su seña secreta', async () => {
    await assertFails(publish('uno', { status: 'encontrada', petId: null, name: '' }));
  });
});

describe('cambiar una publicación', () => {
  const uno = (context = ana()) => doc(context.firestore(), 'posts/uno');
  const edit = (changes = {}) => ({ updatedAt: serverTimestamp(), ...changes });
  const closing = (changes = {}) => ({
    status: 'en-casa',
    closedAt: serverTimestamp(),
    returnedBy: null,
    ...changes,
  });

  beforeEach(async () => {
    await assertSucceeds(publish('uno'));
  });

  it('su dueña la edita, la cierra y la borra', async () => {
    await assertSucceeds(
      updateDoc(
        uno(),
        edit({
          name: 'Milú',
          description: 'Collar rojo',
          location: new GeoPoint(7.2, -73.2),
          photoPath: 'posts/ana/uno/2.jpg',
          lostAt: hoursAgo(5),
        }),
      ),
    );
    await assertSucceeds(updateDoc(uno(), closing({ returnedBy: 'aviso' })));
    await assertSucceeds(deleteDoc(uno()));
  });

  it('nadie más la edita, la cierra ni la borra', async () => {
    for (const context of [luis(), ...unconfirmed()]) {
      await assertFails(updateDoc(uno(context), edit({ name: 'Otro' })));
      await assertFails(updateDoc(uno(context), closing()));
      await assertFails(deleteDoc(uno(context)));
    }
  });

  it.each([
    ['dueño', { ownerId: 'luis' }],
    ['ficha', { petId: 'otra' }],
    ['fecha de publicación', { createdAt: serverTimestamp() }],
    ['estado', { status: 'en-casa' }],
    ['hora del cambio', { updatedAt: hoursAgo(1) }],
    ['descripción con teléfono', { description: 'Llamar al 300 555 0142' }],
    ['foto de otra carpeta', { photoPath: 'users/ana/pets/milo/1.jpg' }],
    ['fecha futura', { lostAt: hoursAgo(-1) }],
    ['campo de más', { phone: '3005550142' }],
    ['campo borrado', { place: deleteField() }],
  ])('al editar rechaza: %s', async (_, changes) => {
    await assertFails(updateDoc(uno(), edit(changes)));
  });

  it.each([
    ['otra hora', { closedAt: hoursAgo(1) }],
    ['otra forma de volver', { returnedBy: 'Llamar al 3005550142' }],
    ['otro cambio a la vez', { name: 'Otro' }],
    ['otro estado', { status: 'encontrada' }],
  ])('al cerrar rechaza: %s', async (_, changes) => {
    await assertFails(updateDoc(uno(), closing(changes)));
  });

  it('cerrada ya no se edita ni se reabre', async () => {
    await assertSucceeds(updateDoc(uno(), closing()));
    await assertFails(updateDoc(uno(), edit({ name: 'Otro' })));
    await assertFails(updateDoc(uno(), { status: 'perdida' }));
    await assertFails(updateDoc(uno(), closing()));
  });

  it('BUS-07: solo su dueña dice que sigue vigente, con la hora del servidor y sin cambiar nada más', async () => {
    const confirm = { confirmedAt: serverTimestamp() };
    await assertSucceeds(updateDoc(uno(), confirm));
    await assertSucceeds(updateDoc(uno(), confirm));
    await assertFails(updateDoc(uno(luis()), confirm));
    await assertFails(updateDoc(uno(), { confirmedAt: hoursAgo(-24) }));
    await assertFails(updateDoc(uno(), { ...confirm, name: 'Otro' }));
    await assertFails(updateDoc(uno(), { remindedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(uno(), closing()));
    await assertFails(updateDoc(uno(), confirm));
  });

  it('borrarla no permite pasar el límite del día', async () => {
    await assertSucceeds(publish('dos'));
    await assertSucceeds(deleteDoc(uno()));
    await assertFails(publish('tres'));
    await assertFails(publish('uno'));
  });
});

describe('límite de 2 al día', () => {
  it('rechaza la tercera', async () => {
    await assertSucceeds(publish('uno'));
    await assertSucceeds(publish('dos'));
    await assertFails(publish('tres'));
  });

  it('vuelve a permitir al día siguiente', async () => {
    await seedLimit(hoursAgo(24), hoursAgo(25));
    await assertSucceeds(publish('uno'));
    await assertSucceeds(publish('dos'));
    await assertFails(publish('tres'));
  });

  it('cambia de día a la medianoche de Colombia', async () => {
    const now = new Date();
    const today = new Date(now.getTime() - 5 * HOUR);
    today.setUTCHours(0, 0, 0, 0);
    const midnight = today.getTime() + 5 * HOUR;
    await seedLimit(Timestamp.now(), Timestamp.fromMillis(midnight + 1));
    await assertFails(publish('uno'));
    await seedLimit(Timestamp.now(), Timestamp.fromMillis(midnight - 1));
    await assertSucceeds(publish('uno'));
  });

  it('no se puede publicar sin anotarla', async () => {
    const db = ana().firestore();
    await assertFails(setDoc(doc(db, 'posts/uno'), post('uno')));
    await assertSucceeds(publish('uno'));
    await assertFails(setDoc(doc(db, 'posts/dos'), post('dos')));
  });

  it('no se puede publicar más de una con la misma anotación', async () => {
    const db = ana().firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts/uno'), post('uno'));
    batch.set(doc(db, 'posts/dos'), post('dos'));
    batch.set(doc(db, LIMIT), { postId: 'uno', last: serverTimestamp(), previous: null });
    await assertFails(batch.commit());
  });

  it('no se puede borrar, falsear ni cambiar sin publicar', async () => {
    await assertSucceeds(publish('uno'));
    await assertFails(publish('dos', {}, { previous: null }));
    await assertFails(publish('dos', {}, { previous: hoursAgo(48) }));
    await assertFails(publish('dos', {}, { last: hoursAgo(48) }));
    const db = ana().firestore();
    await assertFails(deleteDoc(doc(db, LIMIT)));
    const { last } = (await getDoc(doc(db, LIMIT))).data() ?? {};
    for (const postId of ['uno', 'inventada']) {
      await assertFails(
        setDoc(doc(db, LIMIT), { postId, last: serverTimestamp(), previous: last }),
      );
    }
    await assertFails(getDoc(doc(luis().firestore(), LIMIT)));
  });
});

it('acepta los datos opcionales vacíos', async () => {
  await assertSucceeds(
    publish('uno', {
      petId: null,
      name: '',
      breed: '',
      color: '',
      sex: null,
      place: '',
      description: '',
      behavior: null,
    }),
  );
});

it.each([
  ['a nombre de otra persona', { ownerId: 'luis' }],
  ['con un campo de más', { phone: '3005550142' }],
  ['con un teléfono en la descripción', { description: 'Llamar al\n300 555 01-42 gracias' }],
  ['con un teléfono en el lugar', { place: 'Cabecera +57 (300) 5550142' }],
  ['con un teléfono en el nombre', { name: 'Milo 3005550142' }],
  ['sin foto', { photoPath: null }],
  ['con la foto privada de la ficha', { photoPath: 'users/ana/pets/milo/1.jpg' }],
  ['sin un punto en el mapa', { location: null }],
  ['con una fecha futura', { lostAt: hoursAgo(-1) }],
  ['sin fecha', { lostAt: null }],
  ['con una especie desconocida', { species: 'dragón' }],
  ['con otro estado', { status: 'en-casa' }],
  ['con una descripción muy larga', { description: 'a'.repeat(501) }],
  ['con otra hora de publicación', { createdAt: hoursAgo(1) }],
])('rechaza un reporte %s', async (_, changes) => {
  await assertFails(publish('uno', changes));
});

it('rechaza un reporte sin el correo confirmado', async () => {
  const [context] = unconfirmed();
  const db = context.firestore();
  const batch = writeBatch(db);
  batch.set(doc(db, 'posts/uno'), post('uno'));
  batch.set(doc(db, LIMIT), { postId: 'uno', last: serverTimestamp(), previous: null });
  await assertFails(batch.commit());
});

it('la foto la sube su dueña y la ve cualquier cuenta confirmada', async () => {
  const jpg = { contentType: 'image/jpeg' };
  const small = new Uint8Array(10);
  const path = 'posts/ana/uno/1.jpg';
  await assertFails(uploadBytes(ref(luis().storage(), path), small, jpg));
  await assertSucceeds(uploadBytes(ref(ana().storage(), path), small, jpg));
  await assertSucceeds(getBytes(ref(luis().storage(), path)));
  await assertFails(listAll(ref(luis().storage(), 'posts/ana/uno')));
  await assertFails(deleteObject(ref(luis().storage(), path)));
  await assertFails(uploadBytes(ref(ana().storage(), path), small, jpg));
  await assertFails(
    uploadBytes(ref(ana().storage(), 'posts/ana/uno/2.gif'), small, { contentType: 'image/gif' }),
  );
  for (const context of unconfirmed()) {
    await assertFails(getBytes(ref(context.storage(), path)));
    await assertFails(deleteObject(ref(context.storage(), path)));
  }
  await assertSucceeds(deleteObject(ref(ana().storage(), path)));
});

describe('más fotos', () => {
  const paths = (amount: number, folder = 'posts/ana/uno') =>
    Array.from({ length: amount }, (_, index) => `${folder}/${index + 2}.jpg`);

  it('acepta hasta 4 en total, y al editar se cambian o se quitan', async () => {
    await assertSucceeds(publish('uno', { morePhotos: paths(3) }));
    const uno = doc(ana().firestore(), 'posts/uno');
    const edit = (morePhotos: unknown) =>
      updateDoc(uno, { morePhotos, updatedAt: serverTimestamp() });
    await assertSucceeds(edit(paths(1)));
    await assertSucceeds(edit([]));
    await assertFails(edit(paths(4)));
    await assertFails(edit(paths(1, 'posts/luis/uno')));
  });

  it.each([
    ['más de 4', paths(4)],
    ['una de otra carpeta', [...paths(2), 'users/ana/pets/milo/1.jpg']],
    ['una vacía', [null]],
    ['algo que no es una lista', paths(1)[0]],
    ['un texto cualquiera', ['Llámame al 3005550142']],
  ])('rechaza %s', async (_, morePhotos) => {
    await assertFails(publish('uno', { morePhotos }));
  });
});
