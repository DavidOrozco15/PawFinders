// Prende los emuladores y guarda sus datos cada vez que cambian. Firebase solo los guarda al apagar
// bien, y en Windows basta cerrar la ventana o repetir Ctrl + C para perderlos.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const PROJECT = 'demo-pawfinders';
const CHECK_EVERY_MS = 5_000;
const KEPT_COPIES = 3;
const HUB = 'http://127.0.0.1:4400';
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = 'http://127.0.0.1:8080';
const METADATA = 'firebase-export-metadata.json';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, '.emuladores');

/** Hora de una copia, o 0 si no existe o le falta alguna parte. */
function savedAt(dir) {
  const file = path.join(dir, METADATA);
  try {
    const { auth, firestore, storage } = JSON.parse(readFileSync(file, 'utf8'));
    return auth && firestore && storage ? statSync(file).mtimeMs : 0;
  } catch {
    return 0;
  }
}

/**
 * Copias completas, de la más nueva a la más vieja. Firebase escribe cada copia en una carpeta
 * `firebase-export-...` y al final le cambia el nombre. Windows a veces no deja cambiarlo, pero la
 * copia ya está completa, así que también cuenta.
 */
function getCopies() {
  return readdirSync(dataDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(dataDir, entry.name))
    .filter((dir) => savedAt(dir) > 0)
    .sort((a, b) => savedAt(b) - savedAt(a));
}

/** Borra las copias viejas. Si Windows no deja borrar una, se intenta otra vez en el próximo guardado. */
function removeOldCopies() {
  const kept = getCopies().slice(0, KEPT_COPIES);
  for (const entry of readdirSync(dataDir, { withFileTypes: true })) {
    const dir = path.join(dataDir, entry.name);
    const isCopy = /^(copia-|al-salir$|firebase-export-)/.test(entry.name);
    if (!entry.isDirectory() || !isCopy || kept.includes(dir)) continue;
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Otro programa la tiene abierta.
    }
  }
}

async function responds(url) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

/** Al cerrar la ventana de golpe, el emulador de Firestore puede quedar prendido y ocupar su puerto. */
async function stopLeftoverFirestore() {
  if (!(await responds(FIRESTORE))) return;
  console.log('Apagando un emulador de Firestore que quedó prendido...');
  await fetch(`${FIRESTORE}/shutdown`, { method: 'POST' }).catch(() => {});
  for (let i = 0; i < 20 && (await responds(FIRESTORE)); i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

if (await responds(HUB)) {
  console.error('Los emuladores ya están prendidos en otra ventana. Usa esa o apágala primero.');
  process.exit(1);
}
await stopLeftoverFirestore();

mkdirSync(dataDir, { recursive: true });
const args = ['emulators:start', '--project', PROJECT];
args.push('--config', path.join(root, 'firebase.json'));
// `dataDir` es donde se guardaba antes de tener varias copias.
const latest = getCopies()[0] ?? (savedAt(dataDir) ? dataDir : null);
if (latest) {
  args.push('--import', latest);
  console.log(`Recuperando los datos guardados el ${new Date(savedAt(latest)).toLocaleString()}.`);
} else {
  console.log('No hay datos guardados: empiezas de cero.');
}

const firebase = createRequire(import.meta.url).resolve('firebase-tools/lib/bin/firebase.js');
const child = spawn(process.execPath, [firebase, ...args], {
  // Firebase deja sus archivos temporales en la carpeta donde corre.
  cwd: dataDir,
  env: process.stdout.isTTY ? { FORCE_COLOR: '1', ...process.env } : process.env,
  // Con las dos salidas aparte, seleccionar texto en PowerShell pausa la ventana, no los emuladores.
  stdio: ['inherit', 'pipe', 'pipe'],
});

let stopping = false;
let timer;

/** Cambia cuando cambia una cuenta o un documento. Las fotos siempre llegan con un documento. */
async function getFingerprint() {
  const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
  const read = async (url, options) => {
    const response = await fetch(url, { headers, ...options });
    if (!response.ok) throw new Error(`${response.status} en ${url}`);
    return response.json();
  };
  const [accounts, documents] = await Promise.all([
    read(
      `${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:batchGet?maxResults=-1`,
    ),
    read(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
      method: 'POST',
      body: JSON.stringify({ structuredQuery: { from: [{ allDescendants: true }] } }),
    }),
  ]);
  return JSON.stringify([
    accounts.users,
    documents.map(({ document }) => document && [document.name, document.updateTime]),
  ]);
}

let savedFingerprint;
let lastError;

async function save() {
  try {
    const fingerprint = await getFingerprint();
    if (fingerprint !== savedFingerprint) {
      const startedAt = Date.now();
      const response = await fetch(`${HUB}/_admin/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: path.join(dataDir, `copia-${startedAt}`),
          initiatedBy: 'autosave',
        }),
      });
      const { message } = await response.json();
      const [copy] = getCopies();
      // Si solo falló el cambio de nombre, la copia está completa.
      const isSaved = copy && savedAt(copy) >= startedAt - 1000;
      if (!response.ok && !isSaved) throw new Error(message);
      savedFingerprint = fingerprint;
      removeOldCopies();
    }
    lastError = undefined;
  } catch (error) {
    // Una sola vez: repetirlo taparía los enlaces de los correos.
    if (!stopping && error.message !== lastError) {
      console.error(`No se pudieron guardar los datos: ${error.message}`);
    }
    lastError = error.message;
  }
  if (!stopping) timer = setTimeout(save, CHECK_EVERY_MS);
}

function show(line) {
  // Los guardados automáticos no se muestran: taparían los enlaces de los correos.
  if (/Received export request|Export complete|Export failed/.test(line)) return;
  console.log(line);
  if (line.includes('All emulators ready')) {
    console.log('Los datos se guardan solos, unos segundos después de cada cambio.');
    void save();
  }
  if (line.includes('To verify the email address')) {
    console.log('Para confirmarlo sin abrir el enlace, corre en otra ventana: npm run confirmar');
  }
}
createInterface({ input: child.stdout }).on('line', show);
createInterface({ input: child.stderr }).on('line', show);

function stop() {
  stopping = true;
  clearTimeout(timer);
}

// La terminal también le envía Ctrl + C a Firebase: aquí solo se espera a que termine.
process.on('SIGINT', stop);
for (const signal of ['SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    stop();
    child.kill(signal);
  });
}
child.on('exit', (code) => {
  stop();
  process.exitCode = code ?? 1;
});
