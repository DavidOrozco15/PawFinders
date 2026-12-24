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
  GeoPoint,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';

const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');
const HOUR = 60 * 60 * 1000;

describe('reglas de las coincidencias', () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-pawfinders-parecidas',
      firestore: { rules },
    });
  });
  afterAll(() => env.cleanup());

  it('las crea el servidor; su dueño solo las abre, o dice que no es y lo deshace', async () => {
    const as = (uid: string) => env.authenticatedContext(uid, { email_verified: true }).firestore();
    const match = doc(as('ana'), 'users/ana/matches/luna_perra');
    await assertFails(setDoc(match, { lostId: 'luna' }));
    await env.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), 'users/ana/matches/luna_perra'), {
        lostId: 'luna',
        openedAt: null,
        dismissedAt: null,
      }),
    );
    await assertSucceeds(getDocs(collection(as('ana'), 'users/ana/matches')));
    await assertFails(getDoc(doc(as('eva'), 'users/ana/matches/luna_perra')));
    await assertFails(
      updateDoc(doc(as('eva'), 'users/ana/matches/luna_perra'), { openedAt: serverTimestamp() }),
    );
    await assertSucceeds(updateDoc(match, { openedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(match, { dismissedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(match, { dismissedAt: null }));
    await assertFails(updateDoc(match, { dismissedAt: Timestamp.fromMillis(0) }));
    await assertFails(updateDoc(match, { lostId: 'otra' }));
    await assertFails(deleteDoc(match));
  });
});

/** Las funciones corren en el proyecto de los emuladores, no en uno propio de esta prueba. */
describe('PUB-08: qué publicaciones se cruzan', () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: 'demo-pawfinders' });
  });
  afterAll(() => env.cleanup());

  const getDb = () => env.unauthenticatedContext().firestore();
  const run = async <T>(work: (db: ReturnType<typeof getDb>) => Promise<T>): Promise<T> => {
    let result: T | undefined;
    await env.withSecurityRulesDisabled(async (context) => {
      result = await work(context.firestore());
    });
    return result as T;
  };
  const save = (id: string, data: object) => run((db) => setDoc(doc(db, `posts/${id}`), data));
  const change = (id: string, data: object) => run((db) => updateDoc(doc(db, `posts/${id}`), data));
  const read = async (uid: string, id: string) =>
    (await run((db) => getDoc(doc(db, `users/${uid}/matches/${id}`)))).data();
  const until = async (check: () => Promise<boolean>) => {
    for (let i = 0; i < 100; i++) {
      if (await check()) return;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error('No llegó a tiempo');
  };

  /** Lejos de las demás pruebas, que usan los mismos emuladores. */
  const post = (ownerId: string, status: string, hoursAgo: number, changes = {}) => ({
    ownerId,
    status,
    name: status === 'perdida' ? 'Luna' : '',
    species: 'perro',
    sex: 'hembra',
    breed: 'Golden',
    color: 'Dorada',
    photoPath: `posts/${ownerId}/1.jpg`,
    place: 'Cabecera',
    location: new GeoPoint(5.5, -75.5),
    createdAt: Timestamp.now(),
    lostAt: Timestamp.fromMillis(Date.now() - hoursAgo * HOUR),
    ...changes,
  });

  it('avisa al dueño cuando aparece una parecida, y no por una distinta o propia', async () => {
    await save('par-luna', post('par-ana', 'perdida', 10));
    await save('par-negra', post('par-eva', 'encontrada', 5, { color: 'Negra' }));
    await save('par-propia', post('par-ana', 'encontrada', 5));
    await save('par-perra', post('par-eva', 'encontrada', 5, { color: 'Amarilla' }));
    await until(async () => Boolean(await read('par-ana', 'par-luna_par-perra')));
    expect(await read('par-ana', 'par-luna_par-perra')).toMatchObject({
      petName: 'Luna',
      foundOwnerId: 'par-eva',
      color: 'Amarilla',
      distance: 0,
      hidden: false,
      openedAt: null,
      dismissedAt: null,
    });
    expect(await read('par-ana', 'par-luna_par-negra')).toBeUndefined();
    expect(await read('par-ana', 'par-luna_par-propia')).toBeUndefined();
    // Solo el dueño de la perdida la recibe.
    expect(await read('par-eva', 'par-luna_par-perra')).toBeUndefined();
  }, 40_000);

  it('también si la perdida se publica después que la encontrada', async () => {
    await save('par-gata', post('par-eva', 'encontrada', 3, { species: 'gato', color: 'Gris' }));
    await save('par-misu', post('par-ana', 'perdida', 8, { species: 'gato', color: 'gris claro' }));
    await until(async () => Boolean(await read('par-ana', 'par-misu_par-gata')));
  }, 40_000);

  it('al editar se corrige, y si deja de parecerse se esconde sin perder lo que se respondió', async () => {
    const id = 'par-coco_par-conejo';
    const rabbit = { species: 'otra', breed: 'Conejo', color: 'Blanco' };
    await save('par-coco', post('par-ana', 'perdida', 8, rabbit));
    await save('par-conejo', post('par-eva', 'encontrada', 3, rabbit));
    await until(async () => Boolean(await read('par-ana', id)));
    await run((db) =>
      updateDoc(doc(db, `users/par-ana/matches/${id}`), { dismissedAt: Timestamp.now() }),
    );
    await change('par-conejo', { photoPath: 'posts/par-eva/2.jpg' });
    await until(async () => (await read('par-ana', id))?.photoPath === 'posts/par-eva/2.jpg');
    await change('par-conejo', { color: 'Negro' });
    await until(async () => (await read('par-ana', id))?.hidden === true);
    await change('par-conejo', { color: 'Blanco' });
    await until(async () => (await read('par-ana', id))?.hidden === false);
    expect((await read('par-ana', id))?.dismissedAt).not.toBeNull();
  }, 40_000);

  it('desaparece al cerrar, retirar o borrar cualquiera de las dos', async () => {
    const parrot = { species: 'otra', breed: 'Loro', color: 'Verde' };
    await save('par-paco', post('par-ana', 'perdida', 8, parrot));
    const names = ['uno', 'dos', 'tres'];
    for (const name of names) {
      await save(`par-${name}`, post('par-eva', 'encontrada', 3, parrot));
    }
    const has = async (name: string) => Boolean(await read('par-ana', `par-paco_par-${name}`));
    for (const name of names) await until(() => has(name));
    await change('par-uno', { status: 'en-casa', location: null });
    await change('par-dos', { status: 'retirada' });
    await run((db) => deleteDoc(doc(db, 'posts/par-tres')));
    for (const name of names) await until(async () => !(await has(name)));
    // Si el panel la restaura, vuelve.
    await change('par-dos', { status: 'encontrada' });
    await until(() => has('dos'));
    await change('par-paco', { status: 'en-casa', location: null });
    await until(async () => !(await has('dos')));
  }, 60_000);
});
