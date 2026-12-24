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
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';

const readRules = (name: string) => readFileSync(join(__dirname, '..', name), 'utf8');

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pawfinders-reclamos',
    firestore: { rules: readRules('firestore.rules') },
    storage: { rules: readRules('storage.rules') },
  });
});
afterAll(async () => {
  await env.clearStorage();
  await env.cleanup();
});

/** Ana cuida a una perra que encontró, Luis dice que es suya y Eva no tiene nada que ver. */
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
const POST = 'posts/perra';
const SIGN = 'users/ana/secretSigns/perra';
const POSTS_LIMIT = 'users/ana/limits/posts';
const LIMIT = 'users/luis/limits/claims';
const CLAIM = 'claims/perra_luis';
const CONTACT = `${CLAIM}/private/contact`;

const seed = (path: string, data: object) =>
  env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), path), data));
const at = (context: RulesTestContext, path: string) => doc(context.firestore(), path);

const found = (id: string, changes = {}) => ({
  ownerId: 'ana',
  petId: null,
  status: 'encontrada',
  name: '',
  species: 'perro',
  breed: '',
  color: 'Chocolate',
  sex: 'hembra',
  photoPath: `posts/ana/${id}/1.jpg`,
  location: new GeoPoint(7.12, -73.11),
  place: 'Cabecera',
  lostAt: hoursAgo(1),
  description: 'Tranquila, con collar.',
  behavior: null,
  createdAt: serverTimestamp(),
  ...changes,
});
const sign = (changes = {}) => ({
  text: 'Mancha blanca en la pata de atrás',
  updatedAt: serverTimestamp(),
  ...changes,
});

/** Publica como la app: el reporte, su seña secreta y su anotación en el límite, juntos. */
async function publish(id: string, changes = {}, secret: object | null = sign()) {
  const db = ana().firestore();
  const limit = (await getDoc(doc(db, POSTS_LIMIT))).data();
  const batch = writeBatch(db);
  batch.set(doc(db, `posts/${id}`), found(id, changes));
  if (secret) batch.set(doc(db, `users/ana/secretSigns/${id}`), secret);
  batch.set(doc(db, POSTS_LIMIT), {
    postId: id,
    last: serverTimestamp(),
    previous: limit?.last ?? null,
  });
  return batch.commit();
}

const claim = (postId: string, changes = {}) => ({
  postId,
  keeperId: 'ana',
  claimantId: 'luis',
  claimantName: 'Luis',
  sign: 'Tiene una mancha blanca atrás',
  photoPath: `claims/ana/luis/${postId}/1.jpg`,
  createdAt: serverTimestamp(),
  openedAt: null,
  answer: null,
  answeredAt: null,
  claimantSeenAt: null,
  keeperName: '',
  keeperContact: null,
  ...changes,
});
const contact = (changes = {}) => ({
  phone: '3005550142',
  shareId: 'uno',
  sharedAt: serverTimestamp(),
  ...changes,
});
const share = (withUid: string, changes = {}) => ({
  noticeId: 'perra_luis',
  withUid,
  version: 1,
  text: 'Autorizo compartir mi teléfono',
  acceptedAt: serverTimestamp(),
  withdrawnAt: null,
  ...changes,
});

type SendOptions = { changes?: object; limit?: object; phone?: object; shared?: object };

/** Reclama como la app: el reclamo, su anotación en el límite y, si lo dejó, su teléfono. */
async function send(postId = 'perra', { changes, limit, phone, shared }: SendOptions = {}) {
  const db = luis().firestore();
  const count = (await getDoc(doc(db, LIMIT))).data()?.count ?? 0;
  const batch = writeBatch(db);
  batch.set(doc(db, `claims/${postId}_luis`), claim(postId, changes));
  batch.set(doc(db, LIMIT), { postId, last: serverTimestamp(), count: count + 1, ...limit });
  if (phone) batch.set(doc(db, `claims/${postId}_luis/private/contact`), phone);
  if (shared) batch.set(doc(db, 'users/luis/phoneShares/uno'), shared);
  return batch.commit();
}
const sendWithPhone = () => send('perra', { phone: contact(), shared: share('ana') });

const answer = (value: string, changes = {}) => ({
  answer: value,
  answeredAt: serverTimestamp(),
  keeperName: '',
  keeperContact: null,
  ...changes,
});
const accept = () => updateDoc(at(ana(), CLAIM), answer('aceptado'));
const reject = () => updateDoc(at(ana(), CLAIM), answer('rechazado'));

/** Quien cuida a la mascota comparte su número. */
function shareKeeperPhone({ fields = {}, shared = share('luis') as object | null } = {}) {
  const db = ana().firestore();
  const batch = writeBatch(db);
  if (shared) batch.set(doc(db, 'users/ana/phoneShares/uno'), shared);
  batch.update(doc(db, CLAIM), { keeperContact: contact(), keeperName: 'Ana', ...fields });
  return batch.commit();
}

beforeEach(async () => {
  await env.clearFirestore();
});

describe('publicar una mascota encontrada', () => {
  it('la publica con su seña secreta y cuenta para el límite de 2 al día', async () => {
    await assertSucceeds(publish('perra'));
    await assertSucceeds(publish('otra'));
    await assertFails(publish('tercera'));
  });

  it('la seña secreta solo la ve quien la guardó', async () => {
    await publish('perra');
    await assertSucceeds(getDoc(at(ana(), SIGN)));
    await assertSucceeds(getDoc(at(luis(), POST)));
    for (const context of [luis(), ...outsiders()]) {
      await assertFails(getDoc(at(context, SIGN)));
      await assertFails(getDocs(collection(context.firestore(), 'users/ana/secretSigns')));
      await assertFails(setDoc(at(context, SIGN), sign()));
      await assertFails(deleteDoc(at(context, SIGN)));
    }
  });

  it.each([
    ['sin seña secreta', {}, null],
    ['con la seña vacía', {}, sign({ text: '' })],
    ['con la seña muy larga', {}, sign({ text: 'a'.repeat(301) })],
    ['con la seña a la vista', { secretSign: 'Mancha' }, sign()],
    ['con nombre', { name: 'Luna' }, sign()],
    ['con una ficha', { petId: 'milo' }, sign()],
    ['con un teléfono', { description: 'Llamar al 300 555 0142' }, sign()],
    ['sin foto', { photoPath: null }, sign()],
  ])('no la publica %s', async (_, changes, secret) => {
    await assertFails(publish('perra', changes, secret));
  });

  it('la edita y la cierra solo como entregada a su familia', async () => {
    await publish('perra');
    const closing = (returnedBy: string | null) => ({
      status: 'en-casa',
      closedAt: serverTimestamp(),
      returnedBy,
    });
    const edit = { description: 'Ya comió', updatedAt: serverTimestamp() };
    await assertSucceeds(updateDoc(at(ana(), POST), edit));
    await assertSucceeds(setDoc(at(ana(), SIGN), sign({ text: 'Oreja partida' })));
    await assertFails(updateDoc(at(luis(), POST), edit));
    await assertFails(updateDoc(at(ana(), POST), { ...edit, status: 'perdida' }));
    await assertFails(updateDoc(at(luis(), POST), closing('familia')));
    await assertFails(updateDoc(at(ana(), POST), closing('sola')));
    await assertSucceeds(updateDoc(at(ana(), POST), closing('familia')));
    await assertFails(updateDoc(at(ana(), POST), edit));
  });
});

describe('reclamarla', () => {
  beforeEach(async () => {
    await publish('perra');
  });

  it('la reclama otra cuenta, con o sin foto y teléfono', async () => {
    await assertSucceeds(sendWithPhone());
    await seed('posts/otra', found('otra'));
    await assertSucceeds(send('otra', { changes: { photoPath: null, claimantName: '' } }));
  });

  it('solo lo leen quien reclama y quien la cuida', async () => {
    await send();
    for (const [context, role] of [
      [ana(), 'keeperId'],
      [luis(), 'claimantId'],
    ] as const) {
      const uid = role === 'keeperId' ? 'ana' : 'luis';
      await assertSucceeds(getDoc(at(context, CLAIM)));
      await assertSucceeds(
        getDocs(query(collection(context.firestore(), 'claims'), where(role, '==', uid))),
      );
    }
    for (const context of outsiders()) {
      await assertFails(getDoc(at(context, CLAIM)));
      await assertFails(
        getDocs(query(collection(context.firestore(), 'claims'), where('postId', '==', 'perra'))),
      );
    }
  });

  it('se puede comprobar que aún no se ha reclamado', async () => {
    await assertSucceeds(getDoc(at(luis(), CLAIM)));
    await assertFails(getDoc(at(eva(), CLAIM)));
  });

  it.each([
    ['sin seña', { sign: '' }],
    ['con un teléfono en la seña', { sign: 'Llámame al 300 555 0142' }],
    ['con un teléfono en el nombre', { claimantName: 'Luis 3005550142' }],
    ['con un campo de más', { phone: '3005550142' }],
    ['ya aceptado', { answer: 'aceptado', answeredAt: serverTimestamp() }],
    ['ya abierto', { openedAt: serverTimestamp() }],
    ['para otra persona', { keeperId: 'eva' }],
    ['a nombre de otra persona', { claimantId: 'eva' }],
    ['con la foto de otra carpeta', { photoPath: 'posts/ana/perra/1.jpg' }],
    ['con otra hora', { createdAt: hoursAgo(1) }],
  ])('no se envía %s', async (_, changes) => {
    await assertFails(send('perra', { changes }));
  });

  it('no se reclama una perdida, una entregada ni una que no existe', async () => {
    await seed('posts/perdida', found('perdida', { status: 'perdida' }));
    await seed('posts/entregada', found('entregada', { status: 'en-casa' }));
    for (const id of ['perdida', 'entregada', 'fantasma']) await assertFails(send(id));
  });

  it('una persona no reclama la que ella misma cuida', async () => {
    await seed('posts/propia', found('propia', { ownerId: 'luis' }));
    await assertFails(send('propia', { changes: { keeperId: 'luis' } }));
  });

  it('5 al día, y retirar uno no devuelve el cupo', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (const id of ids) await seed(`posts/${id}`, found(id));
    for (const id of ids.slice(0, 5)) await assertSucceeds(send(id));
    await assertSucceeds(deleteDoc(at(luis(), 'claims/a_luis')));
    await assertFails(send('f'));
    await assertFails(send('f', { limit: { count: 1 } }));
    await assertFails(deleteDoc(at(luis(), LIMIT)));
    await seed(LIMIT, { postId: 'e', last: hoursAgo(25), count: 5 });
    await assertSucceeds(send('f', { limit: { count: 1 } }));
  });

  it('no se envía sin anotarlo', async () => {
    await assertFails(setDoc(at(luis(), CLAIM), claim('perra')));
  });
});

describe('responder el reclamo', () => {
  beforeEach(async () => {
    await publish('perra');
    await sendWithPhone();
  });

  it('el teléfono de quien reclama solo se ve si se acepta', async () => {
    await assertSucceeds(getDoc(at(luis(), CONTACT)));
    await assertFails(getDoc(at(ana(), CONTACT)));
    await assertSucceeds(reject());
    await assertFails(getDoc(at(ana(), CONTACT)));
    await assertSucceeds(accept());
    expect((await assertSucceeds(getDoc(at(ana(), CONTACT)))).data()?.phone).toBe('3005550142');
    for (const context of outsiders()) await assertFails(getDoc(at(context, CONTACT)));
    await assertSucceeds(reject());
    await assertFails(getDoc(at(ana(), CONTACT)));
  });

  it('solo responde quien la cuida', async () => {
    for (const context of [luis(), ...outsiders()]) {
      await assertFails(updateDoc(at(context, CLAIM), answer('aceptado')));
    }
    await assertSucceeds(updateDoc(at(ana(), CLAIM), { openedAt: serverTimestamp() }));
    await assertFails(updateDoc(at(luis(), CLAIM), { openedAt: serverTimestamp() }));
    await assertFails(updateDoc(at(ana(), CLAIM), answer('quizás')));
    await assertFails(updateDoc(at(ana(), CLAIM), answer('aceptado', { sign: 'Otra' })));
    await assertFails(updateDoc(at(ana(), CLAIM), answer('aceptado', { answeredAt: hoursAgo(1) })));
    await assertSucceeds(accept());
    await assertSucceeds(updateDoc(at(luis(), CLAIM), { claimantSeenAt: serverTimestamp() }));
    await assertFails(updateDoc(at(luis(), CLAIM), { sign: 'Ahora sí la correcta' }));
  });

  it('quien la cuida comparte su número solo después de aceptar', async () => {
    await assertFails(shareKeeperPhone());
    await reject();
    await assertFails(shareKeeperPhone());
    await accept();
    await assertFails(shareKeeperPhone({ shared: null }));
    await assertFails(shareKeeperPhone({ shared: share('eva') }));
    await assertFails(shareKeeperPhone({ shared: share('luis', { noticeId: 'otra' }) }));
    await assertSucceeds(shareKeeperPhone());
    await assertSucceeds(updateDoc(at(ana(), CLAIM), { keeperContact: null, keeperName: '' }));
  });

  it('al rechazar uno aceptado, su número no puede seguir ahí', async () => {
    await accept();
    await shareKeeperPhone();
    await assertFails(
      updateDoc(at(ana(), CLAIM), { answer: 'rechazado', answeredAt: serverTimestamp() }),
    );
    await assertSucceeds(reject());
  });

  it('un rechazado no se retira para volver a intentar, pero su teléfono sí', async () => {
    await reject();
    await assertFails(deleteDoc(at(luis(), CLAIM)));
    await assertSucceeds(deleteDoc(at(luis(), CONTACT)));
  });

  it('el teléfono exige autorización y solo lo escribe su dueño', async () => {
    const db = luis().firestore();
    await assertSucceeds(deleteDoc(doc(db, CONTACT)));
    await assertFails(setDoc(doc(db, CONTACT), contact()));
    await assertFails(setDoc(at(ana(), CONTACT), contact()));
    const batch = writeBatch(db);
    batch.set(doc(db, 'users/luis/phoneShares/dos'), share('ana'));
    batch.set(doc(db, CONTACT), contact({ shareId: 'dos' }));
    await assertSucceeds(batch.commit());
  });

  it('quien la cuida borra todo junto con la publicación', async () => {
    for (const context of [luis(), ...outsiders()]) {
      await assertFails(deleteDoc(at(context, POST)));
    }
    const db = ana().firestore();
    const batch = writeBatch(db);
    for (const path of [CONTACT, CLAIM, SIGN, POST]) batch.delete(doc(db, path));
    await assertSucceeds(batch.commit());
  });

  it('quien reclama lo retira con su teléfono', async () => {
    const db = luis().firestore();
    const batch = writeBatch(db);
    batch.delete(doc(db, CLAIM));
    batch.delete(doc(db, CONTACT));
    batch.update(doc(db, 'users/luis/phoneShares/uno'), { withdrawnAt: serverTimestamp() });
    await assertSucceeds(batch.commit());
  });
});

it('la foto del reclamo solo la ven las dos personas', async () => {
  const jpg = { contentType: 'image/jpeg' };
  const small = new Uint8Array(10);
  const path = 'claims/ana/luis/perra/1.jpg';
  await assertFails(uploadBytes(ref(ana().storage(), path), small, jpg));
  await assertSucceeds(uploadBytes(ref(luis().storage(), path), small, jpg));
  await assertSucceeds(getBytes(ref(ana().storage(), path)));
  for (const context of outsiders()) {
    await assertFails(getBytes(ref(context.storage(), path)));
    await assertFails(deleteObject(ref(context.storage(), path)));
  }
  await assertSucceeds(deleteObject(ref(ana().storage(), path)));
});
