// Revisa las claves de la carpeta `claves` y crea la app instalable de prueba en Expo.
// Uso: npm run app:revisar, para solo revisar, o npm run app:crear
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EAS = 'npx --yes eas-cli@28';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folder = path.join(root, 'claves');
const readApp = () => JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
const packageName = readApp().android.package;

const read = (name) => {
  const file = path.join(folder, name);
  if (!existsSync(file)) return null;
  // El Bloc de notas puede agregar una marca invisible al comienzo.
  return readFileSync(file, 'utf8')
    .replace(/^\uFEFF/, '')
    .trim();
};

function readJson(name) {
  const text = read(name);
  if (text === null) return { problem: `Falta el archivo claves/${name}` };
  try {
    return { data: JSON.parse(text) };
  } catch {
    return { problem: `claves/${name} está dañado. Descárgalo otra vez` };
  }
}

function checkApp() {
  const { data, problem } = readJson('google-services.json');
  if (problem) return { problem };
  const names = (data.client ?? []).map(
    ({ client_info: info }) => info?.android_client_info?.package_name,
  );
  return names.includes(packageName)
    ? { project: data.project_info.project_id }
    : {
        problem: `En Firebase la app debe llamarse ${packageName}, pero dice ${names.join(', ') || 'otra cosa'}`,
      };
}

function checkSender(project) {
  const { data, problem } = readJson('notificaciones.json');
  if (problem) return { problem };
  if (data.type !== 'service_account' || !data.private_key) {
    return {
      problem: 'claves/notificaciones.json no es la clave privada de la cuenta de servicio',
    };
  }
  return project && data.project_id !== project
    ? { problem: 'Los dos archivos de Firebase son de proyectos distintos' }
    : {};
}

function checkMaps() {
  const key = read('google-maps.txt');
  if (key === null) return { warning: 'Falta claves/google-maps.txt: el mapa saldrá vacío' };
  return /^AIza[\w-]{30,}$/.test(key)
    ? {}
    : {
        warning: 'claves/google-maps.txt no parece una clave de Google: el mapa puede salir vacío',
      };
}

/** `true` si se puede crear la app. */
function check() {
  if (!existsSync(folder)) {
    console.log('Falta la carpeta claves dentro del proyecto.');
    return false;
  }
  const app = checkApp();
  const results = {
    'Recibir notificaciones (google-services.json)': app,
    'Enviar notificaciones (notificaciones.json)': checkSender(app.project),
    'Mapa (google-maps.txt)': checkMaps(),
  };
  for (const [name, { problem, warning }] of Object.entries(results)) {
    console.log(`${problem ? 'MAL' : warning ? 'OJO' : 'BIEN'}  ${name}`);
    if (problem ?? warning) console.log(`      ${problem ?? warning}.`);
  }
  const failed = Object.values(results).some(({ problem }) => problem);
  if (failed) console.log(`En la carpeta hay: ${readdirSync(folder).join(', ') || 'nada'}.`);
  return !failed;
}

/** `shell` hace falta en Windows, donde npx es un archivo .cmd. */
const run = (command, stdio = 'inherit') =>
  spawnSync(`${EAS} ${command}`, { cwd: root, shell: true, stdio }).status === 0;

function create() {
  if (!run('whoami', 'ignore')) {
    console.log('\nEntra con tu cuenta de Expo:');
    if (!run('login')) return false;
  }
  if (!readApp().extra?.eas?.projectId) {
    console.log('\nVamos a conectar el proyecto con tu cuenta. Responde que sí:');
    if (!run('init')) return false;
  }
  console.log('\nExpo va a crear la app. Puede tardar un buen rato en la fila gratuita.');
  return run('build --platform android --profile prueba');
}

const ready = check();
if (ready && process.argv[2] === 'revisar') console.log('Todo listo para crear la app.');
if (!ready || (process.argv[2] !== 'revisar' && !create())) process.exitCode = 1;
