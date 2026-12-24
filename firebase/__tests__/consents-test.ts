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
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    // Otro proyecto: las pruebas de Firestore corren en paralelo y limpian sus datos.
    projectId: 'demo-pawfinders-permisos',
    firestore: { rules: readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8') },
  });
});

beforeEach(() => env.clearFirestore());
afterAll(() => env.cleanup());

const consent = (changes = {}) => ({
  type: 'datos',
  version: 1,
  text: 'Autorizo el tratamiento de mis datos',
  acceptedAt: serverTimestamp(),
  ...changes,
});
const as = (uid: string) => env.authenticatedContext(uid).firestore();
const path = 'users/ana/consents/datos-v1';

describe('permisos de una cuenta', () => {
  it('su dueña los guarda y los lee', async () => {
    await assertSucceeds(setDoc(doc(as('ana'), path), consent()));
    await assertSucceeds(getDocs(collection(as('ana'), 'users/ana/consents')));
  });

  it('nadie más los lee ni los crea', async () => {
    for (const db of [as('luis'), env.unauthenticatedContext().firestore()]) {
      await assertFails(setDoc(doc(db, path), consent()));
      await assertFails(getDocs(collection(db, 'users/ana/consents')));
    }
  });

  it('no se cambian ni se borran', async () => {
    await setDoc(doc(as('ana'), path), consent());
    await assertFails(updateDoc(doc(as('ana'), path), { text: 'otro texto' }));
    await assertFails(setDoc(doc(as('ana'), path), consent()));
    await assertFails(deleteDoc(doc(as('ana'), path)));
  });

  it.each([
    ['una fecha inventada', consent({ acceptedAt: Timestamp.fromMillis(0) })],
    ['un tipo desconocido', consent({ type: 'otro' })],
    ['una versión distinta a la del documento', consent({ version: 2 })],
    ['un texto vacío', consent({ text: '' })],
    ['campos de más', consent({ telefono: '300' })],
  ])('rechaza %s', async (_, data) => {
    await assertFails(setDoc(doc(as('ana'), path), data));
  });

  it('rechaza un permiso incompleto', async () => {
    await assertFails(setDoc(doc(as('ana'), path), { type: 'datos', version: 1 }));
  });
});
