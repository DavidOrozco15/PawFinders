import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, GeoPoint, setDoc, Timestamp } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';

import { emulators } from '../../firebase.json';

/** La función corre en el proyecto de los emuladores, no en uno propio de esta prueba. */
const PROJECT = 'demo-pawfinders';
const WEB = `http://127.0.0.1:${emulators.hosting.port}`;
const PHOTO = 'posts/cuenta-ana/prueba-pagina/1.jpg';
const SIGN = 'Oreja izquierda doblada';
const PHONE = '3005550142';

let env: RulesTestEnvironment;

const post = {
  ownerId: 'cuenta-ana',
  petId: 'ficha-milo',
  status: 'perdida',
  name: 'Milo <b>"1"</b>',
  species: 'gato',
  breed: 'Criollo',
  color: 'Naranja',
  sex: 'macho',
  photoPath: PHOTO,
  location: new GeoPoint(7.12345, -73.11678),
  place: 'Calle 105 # 23-45, Provenza',
  lostAt: Timestamp.fromDate(new Date('2025-12-24T02:00:00Z')),
  description: 'Collar verde',
  behavior: 'asustadiza',
  createdAt: Timestamp.now(),
};

const save = (id: string, changes = {}) =>
  env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'posts', id), { ...post, ...changes });
  });
const get = async (path: string) => {
  const response = await fetch(`${WEB}${path}`);
  return { status: response.status, headers: response.headers, body: await response.text() };
};

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: PROJECT });
  await env.withSecurityRulesDisabled(async (context) => {
    const file = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    await uploadBytes(ref(context.storage(`gs://${PROJECT}.appspot.com`), PHOTO), file, {
      contentType: 'image/jpeg',
    });
    const db = context.firestore();
    await setDoc(doc(db, 'users/cuenta-ana/private/contact'), { phone: PHONE });
    await setDoc(doc(db, 'users/cuenta-ana/secretSigns/pagina-2'), { text: SIGN });
  });
}, 30_000);
afterAll(() => env.cleanup());

describe('CON-09: página de una publicación', () => {
  it('muestra la foto y la zona a quien no tiene cuenta', async () => {
    await save('pagina-1');
    const { status, headers, body } = await get('/p/pagina-1');
    expect(status).toBe(200);
    expect(headers.get('x-robots-tag')).toBe('noindex');
    expect(body).toContain('Gato criollo, naranja');
    expect(body).toContain('Se perdió el 23 de diciembre de 2025');
    expect(body).toContain('Calle 105, Provenza');
    expect(body).toContain(`<meta property="og:image" content="${WEB}/p/pagina-1/foto`);

    const photo = await fetch(`${WEB}/p/pagina-1/foto`);
    expect(photo.status).toBe(200);
    expect(photo.headers.get('content-type')).toBe('image/jpeg');
  }, 20_000);

  it('PRI-01: no lleva nada privado ni código escrito en los textos', async () => {
    await save('pagina-2', { status: 'encontrada' });
    for (const id of ['pagina-1', 'pagina-2']) {
      const { body } = await get(`/p/${id}`);
      const secrets = ['7.123', '73.116', '23-45', 'Collar verde', PHONE, SIGN, 'cuenta-ana'];
      secrets.concat('ficha-milo', '<b>').forEach((text) => expect(body).not.toContain(text));
    }
  });

  it('cerrada, ya no muestra la foto ni la zona', async () => {
    await save('pagina-3', { status: 'en-casa', name: 'Milo', returnedBy: null });
    const { status, body } = await get('/p/pagina-3');
    expect(status).toBe(200);
    expect(body).toContain('Milo ya está en casa');
    expect(body).not.toContain('Provenza');
    expect(body).not.toContain('<img');
    expect((await get('/p/pagina-3/foto')).status).toBe(404);
  });

  it('responde 404 si no existe', async () => {
    for (const path of ['/p/no-existe', '/p/__mal__', '/p/a.b', '/p/']) {
      const { status, body } = await get(path);
      expect(status).toBe(404);
      expect(body).toContain('no existe');
    }
  });
});
