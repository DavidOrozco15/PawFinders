import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, Timestamp, updateDoc } from 'firebase/firestore';

import { emulators } from '../../firebase.json';

const DAY = 24 * 60 * 60 * 1000;
/** Muy en el pasado, para no tocar las publicaciones de las otras pruebas. */
const start = Date.parse('2019-03-01T15:00:00Z');
const at = (days: number) => Timestamp.fromMillis(start + days * DAY);

/** Pregunta como el servidor: `firebase-admin` no abre dentro de Jest. Devuelve cuántas envió. */
const askOwners = (day: number) =>
  Number(
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `import { initializeApp } from 'firebase-admin/app';
        import { askOwners } from './reminders.js';
        initializeApp({ projectId: 'demo-pawfinders' });
        console.log(await askOwners(new Date(${start + day * DAY})));`,
      ],
      {
        cwd: join(__dirname, '../../functions'),
        encoding: 'utf8',
        env: {
          ...process.env,
          FIRESTORE_EMULATOR_HOST: `127.0.0.1:${emulators.firestore.port}`,
        },
      },
    ),
  );

describe('BUS-07: preguntar si sigue vigente', () => {
  let env: RulesTestEnvironment;
  const run = <T>(work: (db: ReturnType<typeof getDb>) => Promise<T>) =>
    env.withSecurityRulesDisabled(async (context) => {
      await work(context.firestore());
    });
  const getDb = () => env.unauthenticatedContext().firestore();
  const save = (id: string, changes = {}) =>
    run((db) =>
      setDoc(doc(db, `posts/sigue-${id}`), {
        ownerId: 'sigue-ana',
        status: 'perdida',
        name: 'Luna',
        createdAt: at(0),
        ...changes,
      }),
    );
  const ids = ['luna', 'nueva', 'casa', 'retirada'];

  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: 'demo-pawfinders' });
  });
  afterAll(async () => {
    for (const id of ids) await run((db) => deleteDoc(doc(db, `posts/sigue-${id}`)));
    await env.cleanup();
  });

  it('una vez por semana, hasta que sale del mapa, y solo por los reportes activos', async () => {
    await save('luna');
    await save('nueva', { createdAt: at(5) });
    await save('casa', { status: 'en-casa' });
    await save('retirada', { status: 'retirada' });
    // Cada envío queda anotado con la hora real, así que se corrige a la del día que se simula.
    const ask = async (day: number) => {
      const sent = askOwners(day);
      await run(async (db) => {
        for (const id of ids) {
          const ref = doc(db, `posts/sigue-${id}`);
          const remindedAt = (await getDoc(ref)).data()?.remindedAt;
          if (remindedAt?.toMillis() > start + 1000 * DAY) {
            await updateDoc(ref, { remindedAt: at(day) });
          }
        }
      });
      return sent;
    };
    expect(await ask(6)).toBe(0);
    expect(await ask(7)).toBe(1);
    expect(await ask(8)).toBe(0);
    // La otra se publicó 5 días después.
    expect(await ask(12)).toBe(1);
    expect(await ask(14)).toBe(1);
    // Responder empieza la semana otra vez.
    await run((db) => updateDoc(doc(db, 'posts/sigue-luna'), { confirmedAt: at(15) }));
    expect(await ask(21)).toBe(1);
    expect(await ask(22)).toBe(1);
    // La que nadie respondió sale del mapa a los 30 días, y eso se avisa una sola vez.
    expect(await ask(35)).toBe(2);
    expect(await ask(36)).toBe(1);
    expect(await ask(60)).toBe(1);
    expect(await ask(200)).toBe(0);
  }, 60_000);
});
