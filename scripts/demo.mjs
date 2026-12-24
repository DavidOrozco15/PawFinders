// Pone en los emuladores reportes, avisos, pistas y reclamos de personas inventadas, para probar con una sola
// cuenta. Uso: npm run demo, y demo:nuevo, demo:en-casa, demo:aviso, demo:responde, demo:mira,
// demo:contesta, demo:prueba, demo:pista, demo:ve-pista, demo:reclamo, demo:acepta, demo:rechaza, demo:secreto, demo:cupo,
// demo:parecida, demo:distinta, demo:enlace, demo:cerca, demo:cerca-noche, demo:lejos, demo:reportes, demo:panel,
// demo:semana, demo:mes, demo:limpieza, demo:rastro o demo:borrar
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { compareTraits } from '../functions/match.js';

const PROJECT = 'demo-pawfinders';
const BUCKET = `${PROJECT}.appspot.com`;
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ACCOUNTS = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`;
const STORAGE = 'http://127.0.0.1:9199';
const WEB = 'http://127.0.0.1:5000';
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

/** Las demás fotos de Toby, para ver cómo se pasan. */
const morePhotos = { toby: ['perro-cafe-cara', 'perro-cafe-collar'] };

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

/** Personas que dicen tener a tu mascota: una deja su teléfono y la otra no. */
const finders = [
  { id: 'demo-laura', name: 'Laura', phone: '3005550143', place: 'Portería de la Calle 48' },
  { id: 'demo-andres', name: 'Andrés', phone: null, place: 'Parque San Pío' },
];
/** Metros desde donde se perdió: el recorrido avanza hacia el oriente. */
const clues = [
  { north: 160, east: 210, place: 'Panadería de la esquina', direction: 'oriente', photo: true },
  { north: 60, east: 520, place: 'Parque San Pío', direction: null, note: 'Olía las matas.' },
  { north: -180, east: 790, place: 'Calle 45', direction: 'sur', note: 'Cruzó con calma.' },
  { north: -420, east: 980, place: 'Portería de un conjunto', direction: 'quieta' },
];
const photosBySpecies = { perro: 'perra-dorada', gato: 'gato-naranja', otra: 'conejo' };
const owner = { name: 'Julián', phone: '3005550178' };
/** Seña que guardó cada persona inventada que cuida a una mascota encontrada. */
const DEMO_SIGN = 'Tiene una cicatriz pequeña en la oreja izquierda';
/** Personas que reclaman la mascota que encontraste. Sin `sign`, responde con tu seña secreta. */
const claimants = [
  { ...finders[1], sign: 'Es muy cariñosa y le gusta la calle' },
  { ...finders[0], sign: null },
];

/** Personas inventadas que reportan y escriben, para probar el panel web. */
const complainers = [
  { id: 'demo-laura', name: 'Laura' },
  { id: 'demo-andres', name: 'Andrés' },
  { id: 'demo-camila', name: 'Camila' },
];
/** Quienes publicaron las mascotas de prueba, en el mismo orden. */
const people = [
  'Valentina Rueda',
  'Julián Ortiz',
  'Marcela Pinto',
  'Óscar Díaz',
  'Natalia Gómez',
  'Felipe Serrano',
  'Paola Mantilla',
  'Diego Vargas',
  'Liliana Suárez',
  'Hernán Prada',
  'Sofía Carreño',
  'Mateo Jaimes',
  'Gloria Acevedo',
  'Iván Rangel',
];
/** Mascotas que ya volvieron: días desde que se perdieron, días que tardaron, cómo y dónde. */
const reunions = [
  ['toby', 'Rocky', 58, 6, 'aviso', 'Bucaramanga'],
  ['misu', 'Lola', 47, 2, 'sola', 'Floridablanca'],
  ['luna', 'Canela', 39, 9, 'aviso', 'Bucaramanga'],
  ['garfio', 'Simba', 27, 3, 'busqueda', 'Girón'],
  ['simon', 'Pantera', 21, 1, 'aviso', 'Bucaramanga'],
  ['chocolate', '', 16, 4, 'familia', 'Piedecuesta'],
  ['nube', 'Algodón', 11, 5, 'aviso', 'Floridablanca'],
  ['toby', 'Bruno', 6, 2, 'busqueda', 'Bucaramanga'],
  ['luna', 'Nala', 3, 1, null, 'Bucaramanga'],
];
const complaints = [
  ['demo-laura', 'queja', 'Una persona me escribió groserías por fuera de la app.', 3],
  ['demo-andres', 'sugerencia', 'Me gustaría poder cambiar el color del cartel.', 28],
  ['demo-camila', 'problema', 'A veces el mapa se demora en mostrar las mascotas.', 50],
];

/** Si los emuladores se quedan pegados, se avisa en vez de esperar para siempre. */
const DEADLINE = 20_000;

async function request(url, options = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(DEADLINE),
    ...options,
    headers: { ...headers, ...options.headers },
  });
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return response.json();
}

const sendJson = (url, method, body) =>
  request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const text = (stringValue) => ({ stringValue });
const time = (value) => ({ timestampValue: new Date(value).toISOString() });
const none = { nullValue: null };
/** Un punto a esos metros al norte y al este de otro. */
const point = (latitude, longitude, { north, east }) => ({
  geoPointValue: {
    latitude: latitude + north / 111_320,
    longitude: longitude + east / (111_320 * Math.cos((latitude * Math.PI) / 180)),
  },
});

async function readDocuments(collectionId, allDescendants = false) {
  const results = await sendJson(`${FIRESTORE}:runQuery`, 'POST', {
    structuredQuery: { from: [{ collectionId, allDescendants }] },
  });
  return results.filter((result) => result.document);
}

async function findPosts() {
  const results = await readDocuments('posts');
  return results
    .map(({ document: { name, fields } }) => ({
      id: name.split('/').pop(),
      demo: fields.ownerId.stringValue.startsWith('demo-'),
      ownerId: fields.ownerId.stringValue,
      name: fields.name.stringValue,
      species: fields.species.stringValue,
      breed: fields.breed.stringValue,
      color: fields.color.stringValue,
      sex: fields.sex.stringValue ?? null,
      status: fields.status.stringValue,
      createdAt: Date.parse(fields.createdAt.timestampValue),
      // Un caso cerrado ya no guarda su lugar.
      location: fields.location.geoPointValue ?? null,
      lostAt: Date.parse(fields.lostAt.timestampValue),
      photoPaths: [
        fields.photoPath.stringValue,
        ...(fields.morePhotos?.arrayValue.values ?? []).map(({ stringValue }) => stringValue),
      ],
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** Dónde estaba el teléfono la última vez que se abrió la app. La anota `src/lib/test-position.ts`. */
async function findPhone() {
  const [phone] = await readDocuments('pruebas');
  return phone?.document.fields.location.geoPointValue ?? null;
}

/** El punto escrito en el comando, el teléfono, el último reporte propio o el centro de Bucaramanga. */
async function getCenter(saved, args) {
  const numbers =
    args
      .join(' ')
      .match(/-?\d+(\.\d+)?/g)
      ?.map(Number) ?? [];
  if (numbers.length === 2) return { center: numbers, source: 'el punto que escribiste' };
  if (args.length > 0) throw new Error('Escribe el punto así: "7.1193, -73.1227"');
  const phone = await findPhone();
  if (phone) return { center: [phone.latitude, phone.longitude], source: 'donde está tu teléfono' };
  const own = saved.find((post) => !post.demo && post.location);
  if (own) {
    const { latitude, longitude } = own.location;
    return { center: [latitude, longitude], source: `tu reporte de ${own.name || 'tu mascota'}` };
  }
  return { center: BUCARAMANGA, source: 'el centro de Bucaramanga' };
}

const root = path.dirname(fileURLToPath(import.meta.url));

const savePhoto = (photoPath, photo) =>
  request(
    `${STORAGE}/upload/storage/v1/b/${BUCKET}/o?uploadType=media&name=${encodeURIComponent(photoPath)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: readFileSync(path.join(root, 'demo-fotos', `${photo}.jpg`)),
    },
  );

/** `extra` son campos que se agregan o reemplazan. */
async function savePost(id, item, center, extra = {}) {
  const [petName, species, breed, color, sex, photo] = pets[item.pet];
  const [latitude, longitude] = item.base ?? center;
  const now = Date.now();
  const ownerId = `demo-${id}`;
  const photoPath = `posts/${ownerId}/${id}/1.jpg`;

  // Un caso cerrado solo conserva la principal.
  const more = item.status === 'en-casa' ? [] : (morePhotos[item.pet] ?? []);
  const morePaths = more.map((_, index) => `posts/${ownerId}/${id}/${index + 2}.jpg`);

  await savePhoto(photoPath, photo);
  for (const [index, name] of more.entries()) await savePhoto(morePaths[index], name);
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
      morePhotos: { arrayValue: { values: morePaths.map(text) } },
      location: point(latitude, longitude, item),
      place: text('Lugar de prueba'),
      lostAt: time(now - item.hours * HOUR),
      description: text('Reporte de prueba: esta mascota no existe.'),
      behavior: item.behavior ? text(item.behavior) : { nullValue: null },
      createdAt: time(now - Math.floor(item.hours) * HOUR),
      ...extra,
    },
  });
  if (item.status !== 'encontrada') return;
  await sendJson(`${FIRESTORE}/users/${ownerId}/secretSigns/${id}`, 'PATCH', {
    fields: { text: text(DEMO_SIGN), updatedAt: time(now) },
  });
}

async function remove(document, ...photoPaths) {
  await fetch(`${FIRESTORE}/${document}`, {
    method: 'DELETE',
    headers,
    signal: AbortSignal.timeout(DEADLINE),
  });
  for (const photoPath of photoPaths) if (photoPath) await removePhoto(photoPath);
}

const removePhoto = (photoPath) =>
  fetch(`${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(photoPath)}`, {
    method: 'DELETE',
    headers,
    signal: AbortSignal.timeout(DEADLINE),
  });

async function findNotices() {
  return (await readDocuments('notices')).map(({ document: { name, fields } }) => ({
    id: name.split('/').pop(),
    postId: fields.postId.stringValue,
    petName: fields.petName.stringValue || 'la mascota',
    ownerId: fields.ownerId.stringValue,
    finderId: fields.finderId.stringValue,
    photoPath: fields.photoPath.stringValue,
    createdAt: Date.parse(fields.createdAt.timestampValue),
    question: readProof(fields.question),
    livePhoto: readProof(fields.livePhoto),
  }));
}

/** Pregunta o foto que pidió el dueño, o `null`. */
function readProof(field) {
  const proof = field?.mapValue?.fields;
  return proof
    ? {
        text: proof.text?.stringValue,
        code: proof.code?.stringValue,
        photoPath: proof.photoPath?.stringValue,
        times: Number(proof.times.integerValue),
        pending: !proof.answeredAt.timestampValue,
      }
    : null;
}

/** Cambia solo esos campos de un aviso. */
const changeNotice = (id, changes) =>
  sendJson(
    `${FIRESTORE}/notices/${id}?${Object.keys(changes)
      .map((field) => `updateMask.fieldPaths=${field}`)
      .join('&')}`,
    'PATCH',
    { fields: changes },
  );

const buildProof = (previous, content) => ({
  mapValue: {
    fields: {
      ...content,
      times: { integerValue: String((previous?.times ?? 0) + 1) },
      askedAt: time(Date.now()),
      answeredAt: none,
    },
  },
});

async function findSightings() {
  return (await readDocuments('sightings'))
    .map(({ document: { name, fields } }) => ({
      id: name.split('/').pop(),
      postId: fields.postId.stringValue,
      petName: fields.petName.stringValue || 'la mascota',
      ownerId: fields.ownerId.stringValue,
      spotterId: fields.spotterId.stringValue,
      photoPath: fields.photoPath?.stringValue,
      createdAt: Date.parse(fields.createdAt.timestampValue),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

async function findClaims() {
  return (await readDocuments('claims'))
    .map(({ document: { name, fields } }) => ({
      id: name.split('/').pop(),
      postId: fields.postId.stringValue,
      keeperId: fields.keeperId.stringValue,
      claimantId: fields.claimantId.stringValue,
      claimantName: fields.claimantName.stringValue,
      sign: fields.sign.stringValue,
      photoPath: fields.photoPath.stringValue,
      answer: fields.answer.stringValue ?? null,
      createdAt: Date.parse(fields.createdAt.timestampValue),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** Borra los reportes de prueba, lo enviado por personas inventadas o a ellas y los límites del día. */
async function removeDemo(saved) {
  for (const post of saved.filter(({ demo }) => demo)) {
    await remove(`posts/${post.id}`, ...post.photoPaths);
    if (post.status === 'encontrada') await remove(`users/${post.ownerId}/secretSigns/${post.id}`);
  }
  for (const notice of await findNotices()) {
    if ([notice.ownerId, notice.finderId].some((id) => id.startsWith('demo-'))) {
      await remove(`notices/${notice.id}`, notice.photoPath);
      if (notice.livePhoto?.photoPath) await removePhoto(notice.livePhoto.photoPath);
    }
  }
  for (const { id, ownerId, spotterId, photoPath } of await findSightings()) {
    if ([ownerId, spotterId].some((uid) => uid.startsWith('demo-'))) {
      await remove(`sightings/${id}`, photoPath);
    }
  }
  for (const { id, keeperId, claimantId, photoPath } of await findClaims()) {
    if ([keeperId, claimantId].some((uid) => uid.startsWith('demo-'))) {
      await remove(`claims/${id}/private/contact`);
      await remove(`claims/${id}`, photoPath);
    }
  }
  for (const name of ['reports', 'complaints', 'cases']) {
    for (const { document } of await readDocuments(name)) {
      const [, item] = document.name.split('/documents/');
      if (/^(reports|complaints)\/demo-|^cases\/(mensaje_demo-|reporte_\w+_prueba-)/.test(item))
        await remove(item);
    }
  }
  for (const { document } of await readDocuments('users')) {
    const [, user] = document.name.split('/documents/');
    if (user.startsWith('users/demo-')) await remove(user);
  }
  for (const name of ['suspensions', 'userNotes']) {
    for (const { document } of await readDocuments(name)) {
      const [, item] = document.name.split('/documents/');
      if (item.startsWith(`${name}/demo-`)) await remove(item);
    }
  }
  const { users = [] } = await request(`${ACCOUNTS}:batchGet?maxResults=1000`);
  const localIds = users.map(({ localId }) => localId).filter((id) => id.startsWith('demo-'));
  if (localIds.length > 0) {
    await sendJson(`${ACCOUNTS}:batchDelete`, 'POST', { localIds, force: true });
  }
  for (const { document } of await readDocuments('limits', true)) {
    const [, limit] = document.name.split('/documents/');
    if (/\/(notices|sightings|claims)$/.test(limit)) await remove(limit);
  }
}

/** Una persona bloqueada no se ve en la app, y las de prueba siempre se llaman igual. */
async function unblockDemo() {
  for (const { document } of await readDocuments('blocks', true)) {
    const [, block] = document.name.split('/documents/');
    if (/\/blocks\/demo-/.test(block)) await remove(block);
  }
}

const contact = (phone) =>
  phone
    ? {
        mapValue: {
          fields: { phone: text(phone), shareId: text('demo'), sharedAt: time(Date.now()) },
        },
      }
    : none;

/** Lee un documento como lo haría esa persona, con las reglas de seguridad puestas. `null` si no puede. */
async function readAs(uid, document) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  // Los emuladores aceptan una sesión sin firma. Firebase real la rechaza.
  const session = {
    sub: uid,
    user_id: uid,
    email_verified: true,
    aud: PROJECT,
    iss: `https://securetoken.google.com/${PROJECT}`,
    iat: now,
    exp: now + 3600,
    firebase: { sign_in_provider: 'custom', identities: {} },
  };
  const response = await fetch(`${FIRESTORE}/${document}`, {
    headers: { Authorization: `Bearer ${encode({ alg: 'none', typ: 'JWT' })}.${encode(session)}.` },
  });
  if (response.status === 403) return null;
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return (await response.json()).fields;
}

async function describeNoticeAs(uid, noticeId) {
  const fields = await readAs(uid, `notices/${noticeId}`);
  if (!fields) return 'no puede abrir el aviso';
  const phone = fields.ownerContact.mapValue?.fields.phone.stringValue;
  return phone ? `ve tu número: ${phone}` : 've el aviso, pero no tu número';
}

/** Contesta tu último reclamo sobre una mascota de prueba. */
async function answerLastClaim(answer) {
  const claim = (await findClaims()).find(
    ({ keeperId, claimantId }) => keeperId.startsWith('demo-') && !claimantId.startsWith('demo-'),
  );
  if (!claim) {
    throw new Error(
      'Primero abre en la app una mascota de prueba encontrada, toca "Es mi mascota" y envía la seña.',
    );
  }
  const accepted = answer === 'aceptado';
  const mask = ['openedAt', 'answer', 'answeredAt', 'keeperName', 'keeperContact']
    .map((field) => `updateMask.fieldPaths=${field}`)
    .join('&');
  await sendJson(`${FIRESTORE}/claims/${claim.id}?${mask}`, 'PATCH', {
    fields: {
      openedAt: time(Date.now()),
      answer: text(answer),
      answeredAt: time(Date.now()),
      keeperName: text(accepted ? owner.name : ''),
      keeperContact: accepted ? contact(owner.phone) : none,
    },
  });
  return claim;
}

/**
 * Se pierde una mascota a esos metros al norte de la zona que elegiste para tus avisos. `hour` es la
 * hora de Colombia con la que queda publicada: decide si el aviso suena.
 */
async function loseNearZone(north, hour) {
  const [zone] = (await readDocuments('alertSettings')).filter(
    ({ document }) => document.fields.cell.stringValue,
  );
  if (!zone) {
    throw new Error('Primero elige tu zona en la app: Avisos, Ajustar avisos, Elegir la zona.');
  }
  const { latitude, longitude } = zone.document.fields.location.geoPointValue;
  const createdAt = new Date();
  createdAt.setUTCHours(hour + 5, 0, 0, 0);
  if (createdAt > new Date()) createdAt.setUTCDate(createdAt.getUTCDate() - 1);
  const pet = { pet: 'misu', name: 'Pelusa', base: null, north, east: 0, hours: 1 };
  await savePost(`prueba-zona-${Date.now()}`, pet, [latitude, longitude], {
    createdAt: time(createdAt),
    lostAt: time(createdAt.getTime() - HOUR),
  });
}

/** Colores para la mascota que NO se parece a la tuya. */
const otherColors = ['Negro', 'Blanco', 'Gris', 'Naranja'];

/** Alguien publica una encontrada cerca de donde se perdió tu mascota, con esos cambios en sus datos. */
async function findLike(saved, getChanges) {
  const post = saved.find(({ demo, status }) => !demo && status === 'perdida');
  if (!post) throw new Error('Primero publica en la app una mascota perdida.');
  const { latitude, longitude } = post.location;
  // Un poco después de perderse, para que las fechas coincidan.
  const lostAt = post.lostAt + (Date.now() - post.lostAt) / 2;
  const pet = { perro: 'luna', gato: 'garfio', otra: 'nube' }[post.species];
  const data = { breed: post.breed, color: post.color, sex: post.sex, ...getChanges(post) };
  const item = { pet, name: '', base: null, north: 700, east: 500, hours: 0, status: 'encontrada' };
  await savePost(`prueba-parecida-${Date.now()}`, item, [latitude, longitude], {
    breed: text(data.breed),
    color: text(data.color),
    sex: data.sex ? text(data.sex) : none,
    lostAt: time(lostAt),
    description: text('Encontrada de prueba: esta mascota no existe.'),
  });
  return { name: post.name || 'tu mascota', color: data.color };
}

/** Las mismas funciones del servidor, conectadas a los emuladores. */
async function openServer(file) {
  process.env.FUNCTIONS_EMULATOR = 'true';
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199';
  // `firebase-admin` se instala dentro de `functions`.
  const { initializeApp } = createRequire(path.join(root, '../functions/index.js'))(
    'firebase-admin/app',
  );
  initializeApp({ projectId: PROJECT, storageBucket: BUCKET });
  return import(`../functions/${file}`);
}

/**
 * Hace como si hubieran pasado esos días para tus reportes activos: corre sus fechas hacia atrás y ejecuta lo que
 * el servidor hace cada mañana.
 */
async function passDays(saved, days) {
  const mine = saved.filter(
    ({ demo, status }) => !demo && ['perdida', 'encontrada'].includes(status),
  );
  if (mine.length === 0) throw new Error('Primero publica en la app una mascota.');
  const dates = ['createdAt', 'lostAt', 'updatedAt', 'confirmedAt', 'remindedAt'];
  for (const { id } of mine) {
    const { fields } = await request(`${FIRESTORE}/posts/${id}`);
    const saved = dates.filter((name) => fields[name]?.timestampValue);
    const mask = saved.map((name) => `updateMask.fieldPaths=${name}`).join('&');
    await sendJson(`${FIRESTORE}/posts/${id}?${mask}`, 'PATCH', {
      fields: Object.fromEntries(
        saved.map((name) => [
          name,
          time(Date.parse(fields[name].timestampValue) - days * 24 * HOUR),
        ]),
      ),
    });
  }
  const { askOwners } = await openServer('reminders.js');
  await askOwners();
  const { getFreshness } = await import('../functions/freshness.js');
  console.log(`Listo: para tus reportes activos pasaron ${days} días.`);
  for (const { id, name, status } of mine) {
    const { fields } = await request(`${FIRESTORE}/posts/${id}`);
    const read = (field) =>
      fields[field]?.timestampValue ? new Date(fields[field].timestampValue) : null;
    const { askedAt, leavesAt, offMap } = getFreshness({
      createdAt: read('createdAt'),
      updatedAt: read('updatedAt'),
      confirmedAt: read('confirmedAt'),
    });
    const left = Math.ceil((leavesAt - Date.now()) / (24 * HOUR));
    const pet = name || (status === 'encontrada' ? 'La que encontraste' : 'Tu mascota');
    console.log(
      offMap
        ? `  ${pet}: ya NO está en el mapa. El reporte sigue guardado.`
        : `  ${pet}: está en el mapa. ${askedAt ? 'La app te pregunta si sigues' : 'Todavía no toca preguntarte'}. Sin respuesta, le quedan ${left} días.`,
    );
  }
}

const commands = {
  async semana(saved) {
    await passDays(saved, 7);
  },
  async mes(saved) {
    await passDays(saved, 30);
  },
  async parecida(saved) {
    const { name } = await findLike(saved, () => ({}));
    console.log(`Listo: alguien encontró una mascota parecida a ${name}, a unos 860 m.`);
    console.log('Mira la pestaña Avisos: debe decir "¿Será ...?".');
  },
  async distinta(saved) {
    if (saved.some(({ demo, status, color }) => !demo && status === 'perdida' && !color)) {
      console.log('Ojo: si tu mascota no tiene color, la app no puede descartar por él.');
    }
    const { name, color } = await findLike(saved, (post) => ({
      color:
        otherColors.find((color) => !compareTraits(post, { color, sex: null }).color) ?? 'Verde',
    }));
    console.log(`Listo: alguien encontró una mascota de otro color (${color}) que ${name}.`);
    console.log('No debe llegar ningún aviso nuevo.');
  },
  async cerca() {
    await loseNearZone(800, 12);
    console.log('Listo: Pelusa, una gata, se perdió a 800 m de tu zona. Debe sonar.');
  },
  async 'cerca-noche'() {
    await loseNearZone(800, 2);
    console.log(
      'Listo: Pelusa se perdió a 800 m de tu zona, a las 2 a. m. Con el silencio prendido no debe sonar.',
    );
  },
  async lejos() {
    await loseNearZone(12_000, 12);
    console.log('Listo: Pelusa se perdió a 12 km de tu zona. No debe llegar ningún aviso.');
  },
  async poner(saved, args) {
    const { center, source } = await getCenter(saved, args);
    await removeDemo(saved);
    await unblockDemo();
    for (const [index, item] of posts.entries()) {
      // Radio 0: son muchos a la vez y no deben llenar el teléfono de notificaciones.
      await savePost(`prueba-${String(index + 1).padStart(2, '0')}`, item, center, {
        alertKm: { integerValue: '0' },
      });
    }
    console.log(`Listo: ${posts.length} reportes de prueba. Centro: ${source}.`);
    if (args.length === 0 && !(await findPhone())) {
      console.log(
        'La app solo muestra los que están a menos de 5 km de tu teléfono. Si no los ves,',
      );
      console.log(
        'abre la app en Inicio con la ubicación encendida y corre este comando otra vez.',
      );
    }
  },
  async nuevo(saved, args) {
    const { center, source } = await getCenter(saved, args);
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
    await removeDemo(saved);
    const amount = saved.filter(({ demo }) => demo).length;
    console.log(
      `Listo: se borraron ${amount} reportes de prueba con sus avisos, pistas y reclamos. Los tuyos siguen ahí.`,
    );
  },
  async aviso(saved) {
    const post = saved.find(({ demo, status }) => !demo && status === 'perdida');
    if (!post) throw new Error('Primero publica en la app una mascota perdida.');
    const sent = (await findNotices()).filter(({ postId }) => postId === post.id);
    const getSent = ({ id }) => sent.find(({ finderId }) => finderId === id)?.createdAt ?? 0;
    // Laura, luego Andrés y después se reemplaza el más viejo.
    const [finder] = [...finders].sort((a, b) => getSent(a) - getSent(b));
    const photoPath = `notices/${post.ownerId}/${finder.id}/${post.id}/${Date.now()}.jpg`;
    await savePhoto(photoPath, photosBySpecies[post.species]);
    await sendJson(`${FIRESTORE}/notices/${post.id}_${finder.id}`, 'PATCH', {
      fields: {
        postId: text(post.id),
        petName: text(post.name),
        ownerId: text(post.ownerId),
        finderId: text(finder.id),
        finderName: text(finder.name),
        photoPath: text(photoPath),
        location: {
          geoPointValue: {
            latitude: post.location.latitude + 0.003,
            longitude: post.location.longitude + 0.002,
          },
        },
        place: text(finder.place),
        note: text('Aviso de prueba. Está bien, la tengo conmigo.'),
        createdAt: time(Date.now()),
        finderContact: contact(finder.phone),
        finderSeenAt: none,
        ownerName: text(''),
        ownerContact: none,
        openedAt: none,
        thankedAt: none,
      },
    });
    console.log(
      `Listo: ${finder.name} avisó que tiene a ${post.name || 'tu mascota'} y ${finder.phone ? '' : 'no '}dejó su teléfono.`,
    );
  },
  async responde() {
    const [notice] = (await findNotices())
      .filter(
        ({ ownerId, finderId }) => ownerId.startsWith('demo-') && !finderId.startsWith('demo-'),
      )
      .sort((a, b) => b.createdAt - a.createdAt);
    if (!notice) {
      throw new Error('Primero abre en la app una mascota de prueba, toca "Está conmigo" y avisa.');
    }
    const mask = ['openedAt', 'ownerName', 'ownerContact']
      .map((field) => `updateMask.fieldPaths=${field}`)
      .join('&');
    await sendJson(`${FIRESTORE}/notices/${notice.id}?${mask}`, 'PATCH', {
      fields: {
        openedAt: time(Date.now()),
        ownerName: text(owner.name),
        ownerContact: contact(owner.phone),
      },
    });
    console.log(
      `Listo: ${owner.name}, el dueño inventado de ${notice.petName}, compartió su número contigo.`,
    );
  },
  async contesta(saved) {
    const notice = (await findNotices()).find(
      ({ finderId, question, livePhoto }) =>
        finderId.startsWith('demo-') && (question?.pending || livePhoto?.pending),
    );
    if (!notice) {
      throw new Error(
        'Primero abre en la app el aviso de Laura o de Andrés, y hazle una pregunta o pídele una foto.',
      );
    }
    const { id, ownerId, finderId, postId, question, livePhoto } = notice;
    const { name } = finders.find((finder) => finder.id === finderId);
    if (question?.pending) {
      const { fields } = await request(`${FIRESTORE}/notices/${id}`);
      const answered = structuredClone(fields.question);
      answered.mapValue.fields.answer = text('Respuesta de prueba: lleva un collar rojo.');
      answered.mapValue.fields.answeredAt = time(Date.now());
      await changeNotice(id, { question: answered });
      console.log(`Listo: ${name} respondió tu pregunta "${question.text}".`);
    }
    if (livePhoto?.pending) {
      const { species } = saved.find((post) => post.id === postId);
      const photoPath = `notices/${ownerId}/${finderId}/${postId}/${Date.now()}.jpg`;
      await savePhoto(photoPath, photosBySpecies[species]);
      const { fields } = await request(`${FIRESTORE}/notices/${id}`);
      const answered = structuredClone(fields.livePhoto);
      answered.mapValue.fields.photoPath = text(photoPath);
      answered.mapValue.fields.answeredAt = time(Date.now());
      await changeNotice(id, { livePhoto: answered });
      console.log(
        `Listo: ${name} envió una foto SIN el número ${livePhoto.code}, como haría un estafador.`,
      );
    }
  },
  async prueba() {
    const [notice] = (await findNotices())
      .filter(
        ({ ownerId, finderId }) => ownerId.startsWith('demo-') && !finderId.startsWith('demo-'),
      )
      .sort((a, b) => b.createdAt - a.createdAt);
    if (!notice) {
      throw new Error('Primero abre en la app una mascota de prueba, toca "Está conmigo" y avisa.');
    }
    // Una vez pregunta y a la siguiente pide la foto.
    if ((notice.question?.times ?? 0) <= (notice.livePhoto?.times ?? 0)) {
      const question = { text: text('¿Lleva collar? ¿Cómo es?'), answer: text('') };
      await changeNotice(notice.id, { question: buildProof(notice.question, question) });
      console.log(`Listo: el dueño inventado de ${notice.petName} te hizo una pregunta.`);
    } else {
      const code = String(100 + Math.floor(Math.random() * 900));
      const photo = { code: text(code), photoPath: none };
      await changeNotice(notice.id, { livePhoto: buildProof(notice.livePhoto, photo) });
      console.log(
        `Listo: el dueño inventado de ${notice.petName} te pidió una foto con el número ${code}.`,
      );
    }
  },
  async mira() {
    const notices = (await findNotices()).filter(({ finderId }) => finderId.startsWith('demo-'));
    if (notices.length === 0) throw new Error('No hay avisos de prueba. Corre: npm run demo:aviso');
    for (const { id, finderId } of notices) {
      const { name } = finders.find((finder) => finder.id === finderId);
      console.log(`Aviso de ${name}:`);
      console.log(`  ${name} ${await describeNoticeAs(finderId, id)}.`);
      console.log(`  Otra persona con cuenta ${await describeNoticeAs('demo-curiosa', id)}.`);
    }
  },
  async pista(saved) {
    const post = saved.find(({ demo, status }) => !demo && status === 'perdida');
    if (!post) throw new Error('Primero publica en la app una mascota perdida.');
    const sent = (await findSightings()).filter(
      ({ postId, spotterId }) => postId === post.id && spotterId.startsWith('demo-'),
    ).length;
    if (sent === clues.length) {
      throw new Error(
        `Ya están las ${clues.length} pistas de prueba. Para empezar de nuevo: npm run demo:borrar`,
      );
    }
    const clue = clues[sent];
    const now = Date.now();
    // Cada pista queda después de la anterior y antes de ahora.
    const seenAt = post.lostAt + (1 - 0.6 ** (sent + 1)) * (now - post.lostAt);
    const { latitude, longitude } = post.location;
    const id = `demo-${post.id}-${sent + 1}`;
    const photoPath = `sightings/${post.ownerId}/demo-camila/${id}/1.jpg`;
    if (clue.photo) await savePhoto(photoPath, photosBySpecies[post.species]);
    await sendJson(`${FIRESTORE}/sightings/${id}`, 'PATCH', {
      fields: {
        photoPath: clue.photo ? text(photoPath) : none,
        postId: text(post.id),
        petName: text(post.name),
        ownerId: text(post.ownerId),
        spotterId: text('demo-camila'),
        location: point(latitude, longitude, clue),
        place: text(clue.place),
        seenAt: time(seenAt),
        direction: clue.direction ? text(clue.direction) : none,
        note: text(clue.note ?? ''),
        createdAt: time(now),
        openedAt: none,
      },
    });
    console.log(
      `Listo: alguien vio a ${post.name || 'tu mascota'}. Pista ${sent + 1} de ${clues.length}${clue.photo ? ', con foto' : ''}: ${clue.place}.`,
    );
  },
  async 've-pista'() {
    const sighting = (await findSightings()).find(
      ({ ownerId, spotterId }) => ownerId.startsWith('demo-') && !spotterId.startsWith('demo-'),
    );
    if (!sighting) {
      throw new Error(
        'Primero abre en la app una mascota de prueba, toca "La vi" y envía la pista.',
      );
    }
    const document = `sightings/${sighting.id}`;
    const seen = await readAs(sighting.ownerId, document);
    const stranger = await readAs('demo-curiosa', document);
    const format = { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' };
    console.log(`Tu última pista de ${sighting.petName}:`);
    if (seen) {
      const { latitude, longitude } = seen.location.geoPointValue;
      const seenAt = new Date(seen.seenAt.timestampValue).toLocaleString('es-CO', format);
      console.log('  El dueño la ve:');
      console.log(
        `    Lugar: ${seen.place.stringValue || 'sin nombre'} (${latitude}, ${longitude})`,
      );
      console.log(`    Hora: ${seenAt}`);
      console.log(`    Iba hacia: ${seen.direction.stringValue ?? 'no se sabe'}`);
      console.log(`    Nota: ${seen.note.stringValue || 'ninguna'}`);
      console.log(`    Foto: ${seen.photoPath?.stringValue ? 'sí' : 'ninguna'}`);
    } else console.log('  El dueño NO la puede abrir.');
    console.log(`  Otra persona con cuenta ${stranger ? 'SÍ' : 'no'} la puede abrir.`);
  },
  async reclamo(saved) {
    const post = saved.find(({ demo, status }) => !demo && status === 'encontrada');
    if (!post) throw new Error('Primero publica en la app una mascota encontrada.');
    const claims = (await findClaims()).filter(({ postId }) => postId === post.id);
    const claimant = claimants.find(
      ({ id }) => !claims.some(({ claimantId }) => claimantId === id),
    );
    if (!claimant) {
      throw new Error(
        'Andrés y Laura ya la reclamaron. Para empezar de nuevo: npm run demo:borrar',
      );
    }
    const secret = await request(`${FIRESTORE}/users/${post.ownerId}/secretSigns/${post.id}`);
    const claimId = `${post.id}_${claimant.id}`;
    const photoPath = `claims/${post.ownerId}/${claimant.id}/${post.id}/${Date.now()}.jpg`;
    await savePhoto(photoPath, photosBySpecies[post.species]);
    if (claimant.phone) {
      const { fields } = contact(claimant.phone).mapValue;
      await sendJson(`${FIRESTORE}/claims/${claimId}/private/contact`, 'PATCH', { fields });
    }
    await sendJson(`${FIRESTORE}/claims/${claimId}`, 'PATCH', {
      fields: {
        postId: text(post.id),
        keeperId: text(post.ownerId),
        claimantId: text(claimant.id),
        claimantName: text(claimant.name),
        sign: text(claimant.sign ?? secret.fields.text.stringValue),
        photoPath: text(photoPath),
        createdAt: time(Date.now()),
        openedAt: none,
        answer: none,
        answeredAt: none,
        claimantSeenAt: none,
        keeperName: text(''),
        keeperContact: none,
      },
    });
    console.log(
      `Listo: ${claimant.name} dice que es su mascota, con ${claimant.sign ? 'una seña equivocada y sin dejar' : 'la seña correcta, y dejó'} su teléfono.`,
    );
  },
  async acepta() {
    await answerLastClaim('aceptado');
    console.log(`Listo: ${owner.name}, que la cuida, aceptó tu reclamo y compartió su número.`);
  },
  async rechaza() {
    await answerLastClaim('rechazado');
    console.log(`Listo: ${owner.name}, que la cuida, respondió que tu seña no coincide.`);
  },
  async secreto(saved) {
    const post = saved.find(({ demo, status }) => !demo && status === 'encontrada');
    if (!post) throw new Error('Primero publica en la app una mascota encontrada.');
    const canRead = async (uid, document) => ((await readAs(uid, document)) ? 'SÍ' : 'no');
    const secret = `users/${post.ownerId}/secretSigns/${post.id}`;
    console.log('Tu seña secreta:');
    console.log(`  Tú ${await canRead(post.ownerId, secret)} la puedes leer.`);
    console.log(
      `  Otra persona con cuenta ${await canRead('demo-curiosa', secret)} la puede leer.`,
    );
    for (const claim of await findClaims()) {
      if (claim.postId !== post.id || !claim.claimantId.startsWith('demo-')) continue;
      console.log(
        `  ${claim.claimantName}, que la reclama, ${await canRead(claim.claimantId, secret)} la puede leer.`,
      );
      const { phone } = claimants.find(({ id }) => id === claim.claimantId);
      if (!phone) continue;
      const seen = await canRead(post.ownerId, `claims/${claim.id}/private/contact`);
      const answer = claim.answer ? `lo respondiste: ${claim.answer}` : 'aún no lo respondes';
      console.log(`Teléfono de ${claim.claimantName} (${answer}):`);
      console.log(`  Tú ${seen} lo puedes leer.`);
    }
  },
  async enlace(saved) {
    const active = saved.filter(({ status }) => status !== 'en-casa');
    const post = active.find(({ demo }) => !demo) ?? active[0];
    if (!post) throw new Error('Primero publica una mascota en la app o corre: npm run demo');
    const url = `${WEB}/p/${post.id}`;
    const page = await fetch(url);
    const html = await page.text();
    if (!page.ok) throw new Error(`La página respondió ${page.status}.`);
    const { fields } = await request(`${FIRESTORE}/posts/${post.id}`);
    const readOwner = async (document, field) => {
      const response = await fetch(`${FIRESTORE}/users/${post.ownerId}/${document}`, { headers });
      return response.ok ? (await response.json()).fields[field].stringValue : '';
    };
    const hidden = {
      'Tu teléfono': await readOwner('private/contact', 'phone'),
      'El punto exacto del mapa': String(post.location.latitude),
      'La descripción': fields.description.stringValue,
      'La seña secreta': await readOwner(`secretSigns/${post.id}`, 'text'),
      'El código de tu cuenta': post.ownerId,
    };
    console.log(`Página de ${post.name || 'la mascota'}. Ábrela en este computador, sin cuenta:`);
    console.log(`  ${url}`);
    console.log('Lo que no debe llevar:');
    for (const [name, value] of Object.entries(hidden)) {
      const answer = !value ? 'no hay' : html.includes(value) ? 'SÍ aparece' : 'no aparece';
      console.log(`  ${name}: ${answer}.`);
    }
  },
  async panel(saved) {
    const demos = saved.filter(({ demo }) => demo);
    const reported = demos.filter(({ status }) => status !== 'en-casa').slice(0, 2);
    if (reported.length === 0)
      throw new Error('No hay publicaciones de prueba. Corre: npm run demo');
    const owners = [...new Set(demos.map(({ ownerId }) => ownerId))].sort();
    const users = [
      ...complainers,
      ...owners.map((id, index) => ({ id, name: people[index % people.length] })),
    ];
    await sendJson(`${ACCOUNTS}:batchCreate`, 'POST', {
      allowOverwrite: true,
      users: users.map(({ id }, index) => {
        // Repartidas en los dos últimos meses.
        const createdAt = Date.now() - ((index * 7) % 58) * 24 * HOUR - 2 * HOUR;
        return {
          localId: id,
          email: `${id}@ejemplo.invalid`,
          emailVerified: true,
          createdAt: String(createdAt),
          lastLoginAt: String(createdAt + HOUR),
        };
      }),
    });
    for (const { id, name } of users) {
      await sendJson(`${FIRESTORE}/users/${id}`, 'PATCH', { fields: { name: text(name) } });
    }
    for (const [index, [pet, name, days, took, how, city]] of reunions.entries()) {
      const id = `prueba-casa-${index + 1}`;
      // Como queda un caso cerrado: sin el lugar ni la descripción.
      await savePost(
        id,
        { pet, name, base: BUCARAMANGA, north: 0, east: 0, hours: days * 24, status: 'en-casa' },
        BUCARAMANGA,
        {
          ownerId: text(owners[index % owners.length]),
          photoPath: text(`posts/demo-${id}/${id}/1.jpg`),
          closedAt: time(Date.now() - (days - took) * 24 * HOUR),
          returnedBy: how ? text(how) : none,
          city: text(city),
          location: none,
          place: text(''),
          description: text(''),
        },
      );
    }
    const lost = reported.find(({ status }) => status === 'perdida');
    if (lost) {
      for (const [index, clue] of clues.entries()) {
        await sendJson(`${FIRESTORE}/sightings/demo-panel-${index}`, 'PATCH', {
          fields: {
            postId: text(lost.id),
            petName: text(lost.name),
            ownerId: text(lost.ownerId),
            spotterId: text(complainers[index % complainers.length].id),
            location: point(lost.location.latitude, lost.location.longitude, clue),
            place: text(clue.place),
            seenAt: time(Date.now() - (5 - index) * 0.2 * HOUR),
            direction: clue.direction ? text(clue.direction) : none,
            note: text(clue.note ?? ''),
            createdAt: time(Date.now() - (5 - index) * 0.2 * HOUR),
            openedAt: none,
          },
        });
      }
    }
    const [first, second] = reported;
    const reports = [
      ['demo-laura', first, 'dinero', 1, 'Me pidió 200.000 pesos por Nequi para el transporte.'],
      ['demo-andres', first, 'falso', 5],
      ...(second ? [['demo-camila', second, 'maltrato', 20]] : []),
    ];
    for (const [reporterId, post, reason, hours, detail] of reports) {
      await sendJson(`${FIRESTORE}/reports/${reporterId}_publicacion_${post.id}`, 'PATCH', {
        fields: {
          kind: text('publicacion'),
          targetId: text(post.id),
          reporterId: text(reporterId),
          reportedId: text(post.ownerId),
          reason: text(reason),
          ...(detail && { detail: text(detail) }),
          createdAt: time(Date.now() - hours * HOUR),
        },
      });
    }
    for (const [uid, kind, message, hours] of complaints) {
      await sendJson(`${FIRESTORE}/complaints/${uid}-${kind}`, 'PATCH', {
        fields: {
          uid: text(uid),
          kind: text(kind),
          text: text(message),
          createdAt: time(Date.now() - hours * HOUR),
        },
      });
    }
    console.log(
      `Listo: ${users.length} cuentas, ${reunions.length} reencuentros, ${reports.length} reportes de abuso y ${complaints.length} mensajes de prueba. Míralos en ${WEB.replace('127.0.0.1', 'localhost')}/panel`,
    );
  },
  async reportes() {
    const format = { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' };
    const reports = await readDocuments('reports');
    if (reports.length === 0) throw new Error('Todavía no hay reportes de abuso.');
    console.log(`Reportes de abuso: ${reports.length}`);
    for (const { document } of reports) {
      const { kind, reason, detail, reporterId, reportedId, createdAt } = document.fields;
      const id = document.name.split('/').pop();
      const canRead = async (uid) => ((await readAs(uid, `reports/${id}`)) ? 'SÍ' : 'no');
      const date = new Date(createdAt.timestampValue).toLocaleString('es-CO', format);
      console.log(`  ${date}: ${kind.stringValue}, motivo "${reason.stringValue}"`);
      if (detail) console.log(`    Contó: "${detail.stringValue}"`);
      console.log(
        `    La persona reportada ${await canRead(reportedId.stringValue)} lo puede leer.`,
      );
      const block = `users/${reporterId.stringValue}/blocks/${reportedId.stringValue}`;
      const saved = await readAs(reporterId.stringValue, block);
      const seen = (await readAs(reportedId.stringValue, block)) ? 'SÍ' : 'no';
      console.log(
        saved
          ? `    Bloqueada como "${saved.label.stringValue}". Esa persona ${seen} se entera.`
          : '    Esa persona no está bloqueada.',
      );
    }
  },
  async limpieza(saved) {
    const closed = saved.filter(({ demo, status }) => !demo && status === 'en-casa');
    if (closed.length === 0) throw new Error('Primero cierra en la app un reporte tuyo.');
    const count = async () => {
      const ids = closed.map(({ id }) => id);
      const all = [...(await findNotices()), ...(await findSightings()), ...(await findClaims())];
      return all.filter(({ postId }) => ids.includes(postId)).length;
    };
    const before = await count();
    // Como si los casos se hubieran cerrado hace más de 30 días.
    for (const { id } of closed) {
      await sendJson(`${FIRESTORE}/posts/${id}?updateMask.fieldPaths=cleanAt`, 'PATCH', {
        fields: { cleanAt: time(Date.now() - HOUR) },
      });
    }
    const { cleanClosedCases } = await openServer('cleanup.js');
    await cleanClosedCases();
    console.log(`Casos cerrados, como si ya hubieran pasado 30 días: ${closed.length}`);
    console.log(`  Avisos, pistas y reclamos antes: ${before}`);
    console.log(`  Avisos, pistas y reclamos ahora: ${await count()}`);
    for (const { name, location } of saved.filter(({ status }) => status === 'en-casa')) {
      console.log(`  Lugar de ${name || 'la mascota'}: ${location ? 'SÍ se guarda' : 'borrado'}`);
    }
  },
  async rastro() {
    const deleted = await readDocuments('deletedAccounts');
    if (deleted.length === 0) {
      throw new Error('Todavía no se ha borrado ninguna cuenta. Hazlo en Mis datos y repite esto.');
    }
    const { users = [] } = await request(`${ACCOUNTS}:batchGet?maxResults=1000`);
    const all = await sendJson(`${FIRESTORE}:runQuery`, 'POST', {
      structuredQuery: { from: [{ allDescendants: true }] },
    });
    const { items = [] } = await request(`${STORAGE}/storage/v1/b/${BUCKET}/o`);
    for (const { document } of deleted) {
      const uid = document.name.split('/').pop();
      // Los reportes de abuso y la prueba de los permisos se conservan. Un bloqueo es de otra persona.
      const left = all.filter(
        (item) =>
          item.document &&
          !/\/documents\/(deletedAccounts|reports)\//.test(item.document.name) &&
          !item.document.name.includes(`/blocks/${uid}`) &&
          JSON.stringify(item.document).includes(uid),
      );
      const { consents, from } = document.fields;
      const amount = consents.arrayValue.values?.length ?? 0;
      console.log(`Cuenta borrada desde la ${from.stringValue}:`);
      console.log(
        `  Cuenta para entrar: ${users.some((user) => user.localId === uid) ? 'SÍ sigue' : 'borrada'}`,
      );
      console.log(`  Datos que quedan: ${left.length}`);
      left.forEach((item) => console.log(`    ${item.document.name.split('/documents/')[1]}`));
      console.log(`  Fotos que quedan: ${items.filter(({ name }) => name.includes(uid)).length}`);
      console.log(`  Prueba guardada: ${amount} permisos, sin nombre, correo ni teléfono`);
    }
  },
  async cupo() {
    for (const { document } of await readDocuments('limits', true)) {
      const [, limit] = document.name.split('/documents/');
      if (/\/(posts|claims|complaints)$/.test(limit)) await remove(limit);
    }
    console.log('Listo: ya puedes publicar, reclamar y escribirnos otra vez hoy.');
  },
};

const [command, ...args] = process.argv.slice(2);
try {
  await commands[command](await findPosts(), args);
} catch (error) {
  const problems = {
    'fetch failed':
      'Los emuladores están apagados. Préndelos en otra ventana con: npm run emulators',
    TimeoutError:
      'Los emuladores no responden. Apágalos con Ctrl + C, préndelos con npm run emulators y repite.',
  };
  console.error(problems[error.name] ?? problems[error.message] ?? error.message);
  process.exitCode = 1;
}
