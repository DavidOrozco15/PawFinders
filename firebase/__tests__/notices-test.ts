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

const readRules = (name: string) => readFileSync(join(__dirname, '..', name), 'utf8');

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pawfinders-avisos',
    firestore: { rules: readRules('firestore.rules') },
    storage: { rules: readRules('storage.rules') },
  });
});
afterAll(async () => {
  await env.clearStorage();
  await env.cleanup();
});

/** Ana busca a Milo, Luis lo tiene y Eva no tiene nada que ver. */
const ana = () => env.authenticatedContext('ana', { email_verified: true });
const luis = () => env.authenticatedContext('luis', { email_verified: true });
const eva = () => env.authenticatedContext('eva', { email_verified: true });
const outsiders = () => [
  eva(),
  env.authenticatedContext('luis', { email_verified: false }),
  env.authenticatedContext('ana', { email_verified: false }),
  env.unauthenticatedContext(),
];

const HOUR = 60 * 60 * 1000;
const hoursAgo = (hours: number) => Timestamp.fromMillis(Date.now() - hours * HOUR);
const LIMIT = 'users/luis/limits/notices';
const NOTICE = 'notices/milo_luis';

const seed = (path: string, data: object) =>
  env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), path), data));

const seedPost = (id: string, changes = {}) =>
  seed(`posts/${id}`, { ownerId: 'ana', name: 'Milo', status: 'perdida', ...changes });

beforeEach(async () => {
  await env.clearFirestore();
  await seedPost('milo');
});

const notice = (postId: string, changes = {}) => ({
  postId,
  petName: 'Milo',
  ownerId: 'ana',
  finderId: 'luis',
  finderName: 'Luis',
  photoPath: `notices/ana/luis/${postId}/1.jpg`,
  location: new GeoPoint(7.12, -73.11),
  place: 'Calle 48 # 23-45',
  note: 'Está bien.\nLo cuido hasta las 6.',
  createdAt: serverTimestamp(),
  finderContact: null,
  finderSeenAt: null,
  ownerName: '',
  ownerContact: null,
  openedAt: null,
  thankedAt: null,
  ...changes,
});
const contact = (changes = {}) => ({
  phone: '3005550142',
  shareId: 'uno',
  sharedAt: serverTimestamp(),
  ...changes,
});
const share = (withUid: string, changes = {}) => ({
  noticeId: 'milo_luis',
  withUid,
  version: 1,
  text: 'Autorizo compartir mi teléfono',
  acceptedAt: serverTimestamp(),
  withdrawnAt: null,
  ...changes,
});

type SendOptions = {
  changes?: object;
  limit?: object;
  /** Autorización que acompaña al teléfono. */
  shared?: object;
  context?: RulesTestContext;
};

/** Avisa como la app: el aviso, su anotación en el límite y la autorización, juntos. */
async function send(postId = 'milo', { changes, limit, shared, context }: SendOptions = {}) {
  const db = (context ?? luis()).firestore();
  const count = (await getDoc(doc(luis().firestore(), LIMIT))).data()?.count ?? 0;
  const batch = writeBatch(db);
  batch.set(doc(db, `notices/${postId}_luis`), notice(postId, changes));
  batch.set(doc(db, LIMIT), { postId, last: serverTimestamp(), count: count + 1, ...limit });
  if (shared) batch.set(doc(db, 'users/luis/phoneShares/uno'), shared);
  return batch.commit();
}

/** El dueño comparte su número. */
function shareOwnerPhone(
  { fields = {}, shared = share('luis') }: { fields?: object; shared?: object | null } = {},
  context = ana(),
) {
  const db = context.firestore();
  const batch = writeBatch(db);
  if (shared) batch.set(doc(db, 'users/ana/phoneShares/uno'), shared);
  batch.update(doc(db, NOTICE), { ownerContact: contact(), ownerName: 'Ana', ...fields });
  return batch.commit();
}

describe('enviar un aviso', () => {
  it('lo envía quien tiene a la mascota, con o sin teléfono', async () => {
    await assertSucceeds(send());
    await seedPost('otro');
    await assertSucceeds(
      send('otro', {
        changes: { finderContact: contact(), photoPath: null, note: '', place: '' },
        shared: share('ana', { noticeId: 'otro_luis' }),
      }),
    );
  });

  it.each([
    ['a nombre de otra persona', { finderId: 'eva' }],
    ['para quien no es el dueño', { ownerId: 'eva' }],
    ['con otro nombre de la mascota', { petName: 'Llámame' }],
    ['sin un punto en el mapa', { location: null }],
    ['con un teléfono en la nota', { note: 'Llámame al 300 555 01-42' }],
    ['con un teléfono en el lugar', { place: '3005550142' }],
    ['con un teléfono en el nombre', { finderName: 'Luis 3005550142' }],
    ['con una nota muy larga', { note: 'a'.repeat(301) }],
    ['con la foto de otra carpeta', { photoPath: 'users/luis/profile/1.jpg' }],
    ['con otra hora', { createdAt: hoursAgo(1) }],
    ['ya abierto', { openedAt: serverTimestamp() }],
    ['con el número del dueño', { ownerContact: contact() }],
    ['con un campo de más', { phone: '3005550142' }],
    ['con un teléfono sin autorización', { finderContact: contact() }],
  ])('rechaza un aviso %s', async (_, changes) => {
    await assertFails(send('milo', { changes }));
  });

  it.each([
    ['para otra persona', share('eva')],
    ['de otro aviso', share('ana', { noticeId: 'otro_luis' })],
    ['ya retirada', share('ana', { withdrawnAt: serverTimestamp() })],
    ['vieja', share('ana', { acceptedAt: hoursAgo(1) })],
  ])('rechaza un teléfono con una autorización %s', async (_, shared) => {
    await assertFails(send('milo', { changes: { finderContact: contact() }, shared }));
  });

  it('no se avisa de un reporte propio, cerrado o que no existe', async () => {
    await seedPost('propio', { ownerId: 'luis' });
    await assertFails(
      send('propio', { changes: { ownerId: 'luis', photoPath: 'notices/luis/luis/propio/1.jpg' } }),
    );
    await seedPost('cerrado', { status: 'en-casa' });
    await assertFails(send('cerrado'));
    await assertFails(send('inventado'));
  });

  it('no se puede enviar dos veces ni sin el correo confirmado', async () => {
    await assertSucceeds(send());
    await assertFails(send());
    await seedPost('otro');
    for (const context of outsiders()) await assertFails(send('otro', { context }));
  });
});

describe('límite de 5 al día', () => {
  beforeEach(async () => {
    for (const id of ['1', '2', '3', '4', '5', '6']) await seedPost(id);
  });

  it('rechaza el sexto, aunque se elimine otro', async () => {
    for (const id of ['1', '2', '3', '4', '5']) await assertSucceeds(send(id));
    await assertFails(send('6'));
    await assertSucceeds(deleteDoc(doc(luis().firestore(), 'notices/1_luis')));
    await assertFails(send('6'));
    await assertFails(send('6', { limit: { count: 1 } }));
  });

  it('empieza otra vez al día siguiente', async () => {
    await seed(LIMIT, { postId: 'viejo', last: hoursAgo(24), count: 5 });
    await assertFails(send('1'));
    await assertSucceeds(send('1', { limit: { count: 1 } }));
    await assertSucceeds(send('2'));
  });

  it('no se puede avisar sin anotarlo, ni borrar o falsear la anotación', async () => {
    const db = luis().firestore();
    await assertFails(setDoc(doc(db, 'notices/1_luis'), notice('1')));
    await assertSucceeds(send('1'));
    await assertFails(setDoc(doc(db, 'notices/2_luis'), notice('2')));
    await assertFails(send('2', { limit: { count: 1 } }));
    await assertFails(send('2', { limit: { last: hoursAgo(48) } }));
    await assertFails(deleteDoc(doc(db, LIMIT)));
    await assertFails(setDoc(doc(db, LIMIT), { postId: '1', last: serverTimestamp(), count: 2 }));
    await assertFails(getDoc(doc(ana().firestore(), LIMIT)));
  });
});

describe('quién ve un aviso', () => {
  beforeEach(() => assertSucceeds(send()));

  it('solo quien lo envió y el dueño', async () => {
    for (const context of [ana(), luis()]) {
      await assertSucceeds(getDoc(doc(context.firestore(), NOTICE)));
    }
    for (const context of outsiders()) {
      await assertFails(getDoc(doc(context.firestore(), NOTICE)));
    }
  });

  it('cada quien lista solo los suyos', async () => {
    const list = (context: RulesTestContext, field: string, uid: string) =>
      getDocs(query(collection(context.firestore(), 'notices'), where(field, '==', uid)));
    expect((await assertSucceeds(list(ana(), 'ownerId', 'ana'))).size).toBe(1);
    expect((await assertSucceeds(list(luis(), 'finderId', 'luis'))).size).toBe(1);
    for (const context of outsiders()) await assertFails(list(context, 'ownerId', 'ana'));
    await assertFails(getDocs(collection(ana().firestore(), 'notices')));
    await assertFails(
      getDocs(query(collection(eva().firestore(), 'notices'), where('postId', '==', 'milo'))),
    );
  });

  it('quien va a avisar comprueba que aún no lo hizo, pero no pregunta por otros', async () => {
    await assertSucceeds(getDoc(doc(luis().firestore(), 'notices/otro_luis')));
    await assertFails(getDoc(doc(luis().firestore(), 'notices/otro_eva')));
  });

  it('lo eliminan quien lo envió o el dueño, y nadie más', async () => {
    for (const context of outsiders()) {
      await assertFails(deleteDoc(doc(context.firestore(), NOTICE)));
    }
    await assertSucceeds(deleteDoc(doc(luis().firestore(), NOTICE)));
    await seed(NOTICE, notice('milo'));
    await assertSucceeds(deleteDoc(doc(ana().firestore(), NOTICE)));
  });
});

describe('el número del dueño', () => {
  beforeEach(() => assertSucceeds(send()));

  it('lo comparte solo el dueño, y al retirarlo deja de verse', async () => {
    for (const context of [luis(), ...outsiders()]) {
      await assertFails(shareOwnerPhone({}, context));
    }
    await assertSucceeds(shareOwnerPhone());
    const read = async () => (await getDoc(doc(luis().firestore(), NOTICE))).data();
    expect((await read())?.ownerContact.phone).toBe('3005550142');
    await assertFails(getDoc(doc(eva().firestore(), NOTICE)));
    await assertFails(getDoc(doc(luis().firestore(), 'users/ana/private/contact')));

    const db = ana().firestore();
    await assertFails(updateDoc(doc(db, NOTICE), { ownerContact: null }));
    const batch = writeBatch(db);
    batch.update(doc(db, NOTICE), { ownerContact: null, ownerName: '' });
    batch.update(doc(db, 'users/ana/phoneShares/uno'), { withdrawnAt: serverTimestamp() });
    await assertSucceeds(batch.commit());
    expect((await read())?.ownerContact).toBeNull();
  });

  it.each([
    ['sin autorización', { shared: null }],
    ['con una autorización para otra persona', { shared: share('eva') }],
    ['mal escrito', { fields: { ownerContact: contact({ phone: '300 555' }) } }],
    ['con un dato de más', { fields: { ownerContact: contact({ correo: 'ana@correo.com' }) } }],
    ['con otro cambio a la vez', { fields: { note: 'Otra' } }],
  ])('no se comparte %s', async (_, options) => {
    await assertFails(shareOwnerPhone(options));
  });
});

it('quien avisó agrega y retira su teléfono, y el dueño no lo puede cambiar', async () => {
  await assertSucceeds(send());
  const db = luis().firestore();
  const batch = writeBatch(db);
  batch.set(doc(db, 'users/luis/phoneShares/uno'), share('ana'));
  batch.update(doc(db, NOTICE), { finderContact: contact() });
  await assertSucceeds(batch.commit());
  await assertFails(updateDoc(doc(ana().firestore(), NOTICE), { finderContact: null }));
  await assertFails(updateDoc(doc(db, NOTICE), { note: 'Otra' }));
  await assertSucceeds(updateDoc(doc(db, NOTICE), { finderContact: null }));
});

it('el dueño abre el aviso y da las gracias una sola vez; quien avisó marca que lo vio', async () => {
  await assertSucceeds(send());
  const owner = doc(ana().firestore(), NOTICE);
  const finder = doc(luis().firestore(), NOTICE);
  for (const field of ['openedAt', 'thankedAt']) {
    await assertFails(updateDoc(finder, { [field]: serverTimestamp() }));
    await assertFails(updateDoc(owner, { [field]: hoursAgo(1) }));
    await assertSucceeds(updateDoc(owner, { [field]: serverTimestamp() }));
    await assertFails(updateDoc(owner, { [field]: serverTimestamp() }));
  }
  await assertFails(updateDoc(owner, { finderSeenAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(finder, { finderSeenAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(finder, { finderSeenAt: serverTimestamp() }));
});

it('la autorización queda como prueba: solo se le agrega cuándo se retiró', async () => {
  const mine = doc(luis().firestore(), 'users/luis/phoneShares/uno');
  await assertSucceeds(setDoc(mine, share('ana')));
  await assertFails(getDoc(doc(ana().firestore(), 'users/luis/phoneShares/uno')));
  await assertFails(updateDoc(mine, { text: 'Otro texto' }));
  await assertFails(updateDoc(mine, { withdrawnAt: hoursAgo(1) }));
  await assertSucceeds(updateDoc(mine, { withdrawnAt: serverTimestamp() }));
  await assertFails(updateDoc(mine, { withdrawnAt: null }));
  await assertFails(deleteDoc(mine));
});

it('la foto la sube quien avisa y solo la ven esa persona y el dueño', async () => {
  const jpg = { contentType: 'image/jpeg' };
  const small = new Uint8Array(10);
  const path = 'notices/ana/luis/milo/1.jpg';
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
  await assertFails(listAll(ref(ana().storage(), 'notices/ana')));
  await assertSucceeds(deleteObject(ref(ana().storage(), path)));
});
