// Sesión del dueño y peticiones al servidor. La contraseña va directo a Firebase, nunca a nuestro servidor.
// Quien decide si la cuenta puede ver o cambiar algo es el servidor, en cada petición.

/** Con los emuladores la página sale por http, y las cuentas están en otro puerto del computador. */
async function getAuthService() {
  if (location.protocol === 'http:') {
    const emulator = `http://${location.hostname}:9099`;
    return {
      accounts: `${emulator}/identitytoolkit.googleapis.com/v1`,
      tokens: `${emulator}/securetoken.googleapis.com/v1`,
      key: 'demo-key',
    };
  }
  // Firebase Hosting publica aquí la configuración del proyecto.
  const { apiKey } = await (await fetch('/__/firebase/init.json')).json();
  return {
    accounts: 'https://identitytoolkit.googleapis.com/v1',
    tokens: 'https://securetoken.googleapis.com/v1',
    key: apiKey,
  };
}

/** Error que ya trae el texto para mostrar. */
export class ShownError extends Error {}
/** Hay que volver a escribir la contraseña. */
export class SessionError extends ShownError {}

export const describeError = (error) =>
  error instanceof ShownError
    ? error.message
    : 'No pudimos terminar. Revisa tu conexión y vuelve a intentar.';

// La sesión dura hasta cerrar la pestaña.
const SESSION = 'panel:sesion';
let token = null;

function saveSession(idToken, refreshToken, seconds) {
  token = { value: idToken, until: Date.now() + (Number(seconds) - 60) * 1000 };
  sessionStorage.setItem(SESSION, refreshToken);
}

export function closeSession() {
  token = null;
  sessionStorage.removeItem(SESSION);
}

export const hasSession = () => Boolean(sessionStorage.getItem(SESSION));

async function callAuth(action, body) {
  const { accounts, key } = await getAuthService();
  const response = await fetch(`${accounts}/accounts:${action}?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'es' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (response.ok) return data;
  const code = String(data.error?.message);
  if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/.test(code)) {
    throw new ShownError('El correo o la contraseña no coinciden.');
  }
  if (code.includes('TOO_MANY_ATTEMPTS')) {
    throw new ShownError('Hubo demasiados intentos. Espera un rato y vuelve a intentar.');
  }
  if (code.includes('USER_DISABLED')) throw new ShownError('Esta cuenta está bloqueada.');
  throw new Error(code);
}

export async function signIn(email, password) {
  const data = await callAuth('signInWithPassword', { email, password, returnSecureToken: true });
  saveSession(data.idToken, data.refreshToken, data.expiresIn);
}

/** El mismo correo que envía "Olvidé mi contraseña" en la app. */
export const sendPasswordReset = (email) =>
  callAuth('sendOobCode', { requestType: 'PASSWORD_RESET', email });

const askPassword = () => new SessionError('Escribe otra vez tu contraseña para seguir.');

async function getToken() {
  if (token && token.until > Date.now()) return token.value;
  const refreshToken = sessionStorage.getItem(SESSION);
  if (!refreshToken) throw askPassword();
  const { tokens, key } = await getAuthService();
  const response = await fetch(`${tokens}/token?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
  });
  if (response.status === 400) throw askPassword();
  if (!response.ok) throw new Error('sesion');
  const data = await response.json();
  saveSession(data.id_token, data.refresh_token, data.expires_in);
  return token.value;
}

async function send(path, query, body) {
  const search = new URLSearchParams(query);
  const response = await fetch(`/panel/api/${path}?${search}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${await getToken()}`,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  if (response.ok) return response;
  if (response.status === 401) throw askPassword();
  if (response.status === 403) throw new SessionError('Esta cuenta no puede entrar al panel.');
  if (response.status === 404) throw new ShownError('Ya no existe. Actualiza el panel.');
  if (response.status === 400) {
    throw new ShownError('Hay un dato que no sirve. Revísalo y vuelve a intentar.');
  }
  if (response.status === 409) throw new ShownError('Esta cuenta maneja el panel: no se toca.');
  throw new Error(String(response.status));
}

export const get = async (path, query = {}) => (await send(path, query)).json();
export const post = async (path, id, body) => (await send(path, { id }, body)).json();

const photos = new Map();
const MAX_PHOTOS = 200;

/** Dirección local de una foto. Se pide con la sesión: su dirección en el servidor sola no la abre. */
export function getPhoto(kind, id, index = 0) {
  const key = `${kind}/${id}/${index}`;
  if (!photos.has(key)) {
    if (photos.size >= MAX_PHOTOS) {
      const [oldest, url] = photos.entries().next().value;
      photos.delete(oldest);
      url.then(URL.revokeObjectURL, () => {});
    }
    const url = send('foto', { tipo: kind, id, numero: index })
      .then((response) => response.blob())
      .then(URL.createObjectURL);
    photos.set(key, url);
    // Una falla no se queda guardada.
    url.catch(() => photos.delete(key));
  }
  return photos.get(key);
}

/** Olvida las fotos de algo que cambió. */
export function forgetPhotos(kind, id) {
  for (const [key, url] of photos) {
    if (!key.startsWith(`${kind}/${id}/`)) continue;
    photos.delete(key);
    url.then(URL.revokeObjectURL, () => {});
  }
}

/** Al cerrar la sesión no queda ninguna foto en la página. */
export function clearPhotos() {
  photos.forEach((url) => url.then(URL.revokeObjectURL, () => {}));
  photos.clear();
}
