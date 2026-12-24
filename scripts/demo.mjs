// Pone en los emuladores reportes de personas inventadas, para probar el mapa con una sola cuenta.
// Uso: npm run demo, npm run demo:nuevo, npm run demo:en-casa, npm run demo:borrar
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT = 'demo-pawfinders';
const BUCKET = `${PROJECT}.appspot.com`;
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const STORAGE = 'http://127.0.0.1:9199';
/** Solo los emuladores aceptan esta clave, que se salta las reglas de seguridad. */
const headers = { Authorization: 'Bearer owner' };

const HOUR = 60 * 60 * 1000;
const BUCARAMANGA = [7.1193, -73.1227];
const FLORIDABLANCA = [7.0622, -73.0864];
const GIRON = [7.0682, -73.1698];
const PIEDECUESTA = [6.9873, -73.0495];

const pets = {
  toby: ['Toby', 'perro', 'Criollo', 'Café', 'macho', 'perro-cafe'],
  misu: ['Misu', 'gato', 'Criolla', 'Gris', 'hembra', 'gata-gris'],
  nube: ['Nube', 'otra', 'Conejo', 'Blanco', 'macho', 'conejo'],
  luna: ['Luna', 'perro', 'Golden', 'Dorada', 'hembra', 'perra-dorada'],
  simon: ['Simón', 'gato', 'Criollo', 'Negro', 'macho', 'gato-negro'],
  chocolate: ['', 'perro', 'Labradora', 'Chocolate', 'hembra', 'perra-chocolate'],
  garfio: ['Garfio', 'gato', 'Criollo', 'Naranja', 'macho', 'gato-naranja'],
};

/** Metros al norte y al este del centro. `null` en `base` es cerca de la persona que prueba. */
const posts = [
  { pet: 'toby', base: null, north: 380, east: -150, hours: 2, behavior: 'asustadiza' },
  { pet: 'misu', base: null, north: 700, east: 560, hours: 26 },
  { pet: 'chocolate', base: null, north: -900, east: 1300, hours: 5, status: 'encontrada' },
  { pet: 'nube', base: null, north: -1300, east: -1650, hours: 72 },
  { pet: 'luna', base: null, north: 1900, east: -2000, hours: 9, behavior: 'mansa' },
  { pet: 'simon', base: null, north: -2900, east: 300, hours: 30 },
  { pet: 'garfio', base: null, north: -2960, east: 350, hours: 50 },
  { pet: 'misu', name: 'Pelusa', base: null, north: 6100, east: 3200, hours: 14 },
  { pet: 'toby', name: 'Max', base: FLORIDABLANCA, north: 200, east: 100, hours: 7 },
  { pet: 'garfio', name: 'Mango', base: FLORIDABLANCA, north: -500, east: 600, hours: 40 },
  { pet: 'luna', name: 'Kira', base: GIRON, north: 150, east: -200, hours: 20 },
  { pet: 'simon', name: 'Salem', base: GIRON, north: 700, east: 300, hours: 3 },
  { pet: 'chocolate', name: 'Mora', base: PIEDECUESTA, north: 100, east: 100, hours: 11 },
  { pet: 'nube', name: 'Copito', base: PIEDECUESTA, north: -400, east: -500, hours: 60 },
];
const newPost = { pet: 'garfio', name: 'Tigre', base: null, north: 250, east: 280, hours: 0.2 };

async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...headers, ...options.headers } });
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return response.json();
}

const sendJson = (url, method, body) =>
  request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

async function findPosts() {
  const results = await sendJson(`${FIRESTORE}:runQuery`, 'POST', {
    structuredQuery: { from: [{ collectionId: 'posts' }] },
  });
  return results
    .filter((result) => result.document)
    .map(({ document: { name, fields } }) => ({
      id: name.split('/').pop(),
      demo: fields.ownerId.stringValue.startsWith('demo-'),
      name: fields.name.stringValue,
      status: fields.status.stringValue,
      createdAt: Date.parse(fields.createdAt.timestampValue),
      location: fields.location.geoPointValue,
      photoPath: fields.photoPath.stringValue,
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** El punto escrito en el comando, el último reporte propio o el centro de Bucaramanga. */
function getCenter(saved, args) {
  const numbers =
    args
      .join(' ')
      .match(/-?\d+(\.\d+)?/g)
      ?.map(Number) ?? [];
  if (numbers.length === 2) return { center: numbers, source: 'el punto que escribiste' };
  if (args.length > 0) throw new Error('Escribe el punto así: "7.1193, -73.1227"');
  const own = saved.find((post) => !post.demo);
  if (own) {
    const { latitude, longitude } = own.location;
    return { center: [latitude, longitude], source: `tu reporte de ${own.name || 'tu mascota'}` };
  }
  return { center: BUCARAMANGA, source: 'el centro de Bucaramanga' };
}

const root = path.dirname(fileURLToPath(import.meta.url));

async function savePost(id, item, center) {
  const [petName, species, breed, color, sex, photo] = pets[item.pet];
  const [latitude, longitude] = item.base ?? center;
  const now = Date.now();
  const text = (stringValue) => ({ stringValue });
  const time = (value) => ({ timestampValue: new Date(value).toISOString() });
  const ownerId = `demo-${id}`;
  const photoPath = `posts/${ownerId}/${id}/1.jpg`;

  await request(
    `${STORAGE}/upload/storage/v1/b/${BUCKET}/o?uploadType=media&name=${encodeURIComponent(photoPath)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: readFileSync(path.join(root, 'demo-fotos', `${photo}.jpg`)),
    },
  );
  await sendJson(`${FIRESTORE}/posts/${id}`, 'PATCH', {
    fields: {
      ownerId: text(ownerId),
      petId: { nullValue: null },
      status: text(item.status ?? 'perdida'),
      name: text(item.name ?? petName),
      species: text(species),
      breed: text(breed),
      color: text(color),
      sex: text(sex),
      photoPath: text(photoPath),
      location: {
        geoPointValue: {
          latitude: latitude + item.north / 111_320,
          longitude: longitude + item.east / (111_320 * Math.cos((latitude * Math.PI) / 180)),
        },
      },
      place: text('Lugar de prueba'),
      lostAt: time(now - item.hours * HOUR),
      description: text('Reporte de prueba: esta mascota no existe.'),
      behavior: item.behavior ? text(item.behavior) : { nullValue: null },
      createdAt: time(now - Math.floor(item.hours) * HOUR),
    },
  });
}

async function removePosts(demo) {
  for (const { id, photoPath } of demo) {
    await fetch(`${FIRESTORE}/posts/${id}`, { method: 'DELETE', headers });
    await fetch(`${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(photoPath)}`, {
      method: 'DELETE',
      headers,
    });
  }
}

const commands = {
  async poner(saved, args) {
    const { center, source } = getCenter(saved, args);
    await removePosts(saved.filter((post) => post.demo));
    for (const [index, item] of posts.entries()) {
      await savePost(`prueba-${String(index + 1).padStart(2, '0')}`, item, center);
    }
    console.log(`Listo: ${posts.length} reportes de prueba. Centro: ${source}.`);
  },
  async nuevo(saved, args) {
    const { center, source } = getCenter(saved, args);
    await savePost(`prueba-nuevo-${Date.now()}`, newPost, center);
    console.log(`Listo: se acaba de perder ${newPost.name}. Centro: ${source}.`);
  },
  async 'en-casa'(saved) {
    const post = saved.find(({ demo, status }) => demo && status === 'perdida');
    if (!post) throw new Error('No hay reportes de prueba. Corre primero: npm run demo');
    const mask = ['status', 'closedAt', 'returnedBy']
      .map((field) => `updateMask.fieldPaths=${field}`)
      .join('&');
    await sendJson(`${FIRESTORE}/posts/${post.id}?${mask}`, 'PATCH', {
      fields: {
        status: { stringValue: 'en-casa' },
        closedAt: { timestampValue: new Date().toISOString() },
        returnedBy: { nullValue: null },
      },
    });
    console.log(`Listo: ${post.name || 'una mascota sin nombre'} ya está en casa.`);
  },
  async borrar(saved) {
    const demo = saved.filter((post) => post.demo);
    await removePosts(demo);
    console.log(`Listo: se borraron ${demo.length} reportes de prueba. Los tuyos siguen ahí.`);
  },
};

const [command, ...args] = process.argv.slice(2);
try {
  await commands[command](await findPosts(), args);
} catch (error) {
  console.error(
    error.message === 'fetch failed'
      ? 'Los emuladores están apagados. Préndelos en otra ventana con: npm run emulators'
      : error.message,
  );
  process.exitCode = 1;
}
