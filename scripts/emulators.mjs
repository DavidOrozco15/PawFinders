// Prende los emuladores y guarda sus datos cada pocos segundos. Firebase solo los guarda al apagar
// bien, y en Windows basta cerrar la ventana o repetir Ctrl + C para perderlos.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const PROJECT = 'demo-pawfinders';
const SAVE_EVERY_MS = 10_000;
const HUB = 'http://127.0.0.1:4400';
const FIRESTORE = 'http://127.0.0.1:8080';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, '.emuladores');
// Se guarda en dos carpetas por turnos: si un guardado se corta, la otra copia sigue completa.
const autoDirs = [path.join(dataDir, 'copia-1'), path.join(dataDir, 'copia-2')];
const exitDir = path.join(dataDir, 'al-salir');

/** Hora de una copia, o 0 si no existe o le falta alguna parte. */
function savedAt(dir) {
  const file = path.join(dir, 'firebase-export-metadata.json');
  try {
    const { auth, firestore, storage } = JSON.parse(readFileSync(file, 'utf8'));
    return auth && firestore && storage ? statSync(file).mtimeMs : 0;
  } catch {
    return 0;
  }
}

function newest(dirs) {
  return dirs.reduce((best, dir) => (savedAt(dir) > savedAt(best) ? dir : best));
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
for (const name of readdirSync(dataDir)) {
  // Restos de un guardado que se cortó.
  if (name.startsWith('firebase-export-') && !name.endsWith('.json')) {
    rmSync(path.join(dataDir, name), { recursive: true, force: true });
  }
}

const args = ['emulators:start', '--project', PROJECT];
args.push('--config', path.join(root, 'firebase.json'), '--export-on-exit', exitDir);
// `dataDir` es donde se guardaba antes de tener varias copias.
const latest = newest([...autoDirs, exitDir, dataDir]);
if (savedAt(latest)) {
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
  stdio: ['inherit', 'pipe', 'inherit'],
});

let stopping = false;
let timer;

async function save() {
  const target = newest(autoDirs) === autoDirs[0] ? autoDirs[1] : autoDirs[0];
  try {
    const response = await fetch(`${HUB}/_admin/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: target, initiatedBy: 'autosave' }),
    });
    if (!response.ok) throw new Error((await response.json()).message);
  } catch (error) {
    if (!stopping) console.error(`No se pudieron guardar los datos: ${error.message}`);
  }
  if (!stopping) timer = setTimeout(save, SAVE_EVERY_MS);
}

createInterface({ input: child.stdout }).on('line', (line) => {
  // Sin esto, cada guardado escribe dos líneas y tapa los enlaces de los correos.
  const isAutosave = /Received export request|Export complete/.test(line);
  if (stopping || !isAutosave) console.log(line);
  if (line.includes('All emulators ready')) {
    console.log(`Los datos se guardan solos cada ${SAVE_EVERY_MS / 1000} segundos.`);
    void save();
  }
});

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
