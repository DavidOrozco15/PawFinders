import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getBytes, ref, uploadString } from 'firebase/storage';

const readRules = (name: string) => readFileSync(join(__dirname, '..', name), 'utf8');

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    // Proyecto propio: al terminar borra todo, y no debe tocar lo de las demás pruebas.
    projectId: 'demo-pawfinders-base',
    firestore: { rules: readRules('firestore.rules') },
  });
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'cualquiera/existente'), { valor: 1 });
    await uploadString(ref(context.storage(), 'cualquiera/existente.txt'), 'hola');
  });
});

afterAll(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await env.cleanup();
});

describe.each([
  ['sin sesión', () => env.unauthenticatedContext()],
  ['con sesión', () => env.authenticatedContext('ana')],
])('una persona %s', (_, getContext) => {
  it('no lee ni escribe datos sin una regla que lo permita', async () => {
    const db = getContext().firestore();
    await assertFails(getDoc(doc(db, 'cualquiera/existente')));
    await assertFails(setDoc(doc(db, 'cualquiera/nuevo'), { valor: 1 }));
  });

  it('no baja ni sube archivos sin una regla que lo permita', async () => {
    const storage = getContext().storage();
    await assertFails(getBytes(ref(storage, 'cualquiera/existente.txt')));
    await assertFails(uploadString(ref(storage, 'cualquiera/nuevo.txt'), 'hola'));
  });
});
