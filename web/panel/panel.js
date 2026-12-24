// CON-08: panel web del dueño. La contraseña va directo a Firebase, nunca a nuestro servidor. Quien decide
// si la cuenta puede ver o cambiar algo es el servidor, en cada petición: esta página no guarda permisos.
const byId = (id) => document.getElementById(id);

const statuses = { nuevo: 'Nuevo', revision: 'En revisión', resuelto: 'Resuelto' };
const reportKinds = {
  publicacion: 'Publicación',
  aviso: 'Aviso',
  pista: 'Pista',
  reclamo: 'Reclamo',
};
const messageKinds = {
  queja: 'Queja',
  problema: 'Algo no funciona',
  sugerencia: 'Sugerencia',
  datos: 'Mis datos personales',
};
const reasons = {
  falso: 'Es un reporte falso',
  dinero: 'Pide dinero para devolverla',
  acoso: 'Acoso o amenazas',
  maltrato: 'Muestra maltrato animal',
  otra: 'Otra cosa',
};
const postStatuses = { perdida: 'Perdida', encontrada: 'Encontrada', 'en-casa': 'En casa' };
const MAX_TEXT = 1000;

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
class ShownError extends Error {}
/** Hay que volver a escribir la contraseña. */
class SessionError extends ShownError {}

const describeError = (error) =>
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

function closeSession() {
  token = null;
  sessionStorage.removeItem(SESSION);
}

async function signIn(email, password) {
  const { accounts, key } = await getAuthService();
  const response = await fetch(
    `${accounts}/accounts:signInWithPassword?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const data = await response.json();
  if (response.ok) {
    saveSession(data.idToken, data.refreshToken, data.expiresIn);
    return;
  }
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

async function callPanel(path, { id, body } = {}) {
  const query = id ? `?id=${encodeURIComponent(id)}` : '';
  const response = await fetch(`/panel/api/${path}${query}`, {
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
  if (response.status === 404) throw new ShownError('Este caso ya no existe.');
  throw new Error(String(response.status));
}

/** Todo lo que escriben las personas entra como texto, nunca como HTML. */
function element(tag, { text, ...properties } = {}, ...children) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(properties)) {
    if (name.startsWith('aria-')) node.setAttribute(name, value);
    else node[name] = value;
  }
  node.append(...children.filter(Boolean));
  return node;
}

const showError = (node, text = '') => {
  node.textContent = text;
  node.hidden = !text;
};

const dates = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const describeDate = (time) => (time ? dates.format(time) : 'Sin fecha');
const count = (amount, one, many) => `${amount} ${amount === 1 ? one : many}`;
const getPerson = (name) => name || 'alguien sin nombre';
const badge = (status) =>
  element('span', { className: `estado ${status}`, text: statuses[status] });

/** Evita que se envíe dos veces. */
async function runButton(button, action) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = 'Un momento…';
  try {
    await action();
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

const state = { cases: [], status: 'nuevo', type: '', openId: null };
let photoUrl = null;

/** Quita de la página lo que se estaba viendo. */
function clearDetail(text = 'Elige un caso de la lista para verlo completo.') {
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = null;
  byId('detalle').replaceChildren(element('p', { className: 'suave centro', text }));
}

function showSignIn(message) {
  closeSession();
  state.cases = [];
  state.openId = null;
  clearDetail();
  byId('casos').replaceChildren();
  byId('panel').hidden = true;
  byId('panel').classList.remove('con-caso');
  byId('entrada').hidden = false;
  byId('clave').value = '';
  showError(byId('error-entrada'), message);
  byId('correo').focus();
}

/** Muestra el error donde ocurrió, o vuelve a la entrada si la sesión ya no sirve. */
function handleError(error, node) {
  if (error instanceof SessionError) showSignIn(error.message);
  else showError(node, describeError(error));
}

function renderList() {
  const byType = state.cases.filter(({ type }) => !state.type || type === state.type);
  const pending = state.cases.filter(({ status }) => status === 'nuevo').length;
  byId('pendientes').textContent = pending || '';
  byId('estados').replaceChildren(
    ...Object.entries({ ...statuses, '': 'Todos' }).map(([value, label]) => {
      const amount = byType.filter(({ status }) => !value || status === value).length;
      return element('button', {
        type: 'button',
        text: `${label} (${amount})`,
        'aria-pressed': String(state.status === value),
        onclick: () => {
          state.status = value;
          renderList();
        },
      });
    }),
  );
  const shown = byType.filter(({ status }) => !state.status || status === state.status);
  byId('casos').replaceChildren(
    ...shown.map((item) => {
      const isMessage = item.type === 'mensaje';
      const title = isMessage
        ? messageKinds[item.kind]
        : `${reportKinds[item.kind]}: ${item.reasons.map((reason) => reasons[reason]).join(', ')}`;
      const button = element(
        'button',
        {
          type: 'button',
          className: 'caso',
          'aria-current': String(item.id === state.openId),
          onclick: () => openCase(item.id),
        },
        element(
          'span',
          { className: 'linea' },
          badge(item.status),
          element('span', {
            className: 'suave',
            text: describeDate(item.lastAt),
          }),
        ),
        element('b', { text: title }),
        isMessage && element('span', { className: 'corta', text: item.text }),
        element('span', {
          className: 'suave',
          text: isMessage
            ? `De ${getPerson(item.person)}${item.replied ? '. Ya respondiste' : ''}`
            : `Contra ${getPerson(item.person)}. ${count(item.amount, 'persona lo reportó', 'personas lo reportaron')}`,
        }),
      );
      return element('li', {}, button);
    }),
  );
  const empty = byId('vacio');
  empty.hidden = shown.length > 0;
  empty.textContent = state.cases.length ? 'No hay casos con ese filtro.' : 'No ha llegado nada.';
}

async function loadCases() {
  showError(byId('error-lista'));
  const { email, cases } = await (await callPanel('casos')).json();
  state.cases = cases;
  byId('quien').textContent = email;
  byId('entrada').hidden = true;
  byId('panel').hidden = false;
  renderList();
}

const facts = (entries) =>
  element(
    'dl',
    {},
    ...entries
      .filter(([, value]) => value)
      .flatMap(([name, value]) => [element('dt', { text: name }), element('dd', { text: value })]),
  );

const card = (title, ...children) =>
  element('div', { className: 'tarjeta' }, element('h3', { text: title }), ...children);

const renderPerson = (title, { name, email, joinedAt, reports, posts }) =>
  card(
    title,
    facts([
      ['Nombre', name || 'Sin nombre'],
      ['Correo', email ?? 'Ya no tiene cuenta'],
      ['Cuenta creada', joinedAt && describeDate(joinedAt)],
      ['Publicaciones', String(posts)],
      ['Veces reportada', String(reports)],
    ]),
  );

function renderTarget({ id, kind, target, page }) {
  if (!target) {
    return card(
      'Lo reportado',
      element('p', { className: 'suave', text: 'Ya no existe: su dueño lo borró o se venció.' }),
    );
  }
  const photo = target.hasPhoto && element('img', { className: 'foto', alt: 'Foto reportada' });
  if (photo) loadPhoto(id, photo);
  const details = facts([
    ['Mascota', target.name || 'Sin nombre'],
    ['Estado', postStatuses[target.status]],
    ['Especie y raza', [target.species, target.breed].filter(Boolean).join(', ')],
    ['Color', target.color],
    ['Lugar', target.place],
    [kind === 'publicacion' ? 'Descripción' : 'Nota', target.text],
    ['Publicado', describeDate(target.createdAt)],
  ]);
  return card(
    `Lo reportado: ${reportKinds[kind].toLowerCase()}`,
    element('div', { className: `reportado${photo ? ' con-foto' : ''}` }, photo, details),
    kind === 'reclamo' &&
      element('p', {
        className: 'suave',
        text: 'La seña que escribió es privada entre las dos personas y no se muestra aquí.',
      }),
    page &&
      element('a', {
        href: page,
        target: '_blank',
        rel: 'noopener',
        text: 'Abrir su página pública',
      }),
  );
}

/** La foto se pide con la sesión: su dirección sola no la abre. */
async function loadPhoto(id, image) {
  try {
    const url = URL.createObjectURL(await (await callPanel('foto', { id })).blob());
    if (state.openId !== id || !image.isConnected) {
      URL.revokeObjectURL(url);
      return;
    }
    photoUrl = url;
    image.src = url;
  } catch {
    image.alt = 'No pudimos traer la foto';
  }
}

function renderForm(item) {
  const isMessage = item.type === 'mensaje';
  const options = Object.entries(statuses).map(([value, label]) =>
    element(
      'label',
      { className: 'opcion' },
      element('input', { type: 'radio', name: 'estado', value, checked: item.status === value }),
      label,
    ),
  );
  const note = element('textarea', { id: 'nota', maxLength: MAX_TEXT, value: item.note });
  const reply =
    isMessage && element('textarea', { id: 'respuesta', maxLength: MAX_TEXT, value: item.reply });
  const error = element('p', { className: 'error', hidden: true });
  error.setAttribute('role', 'alert');
  const done = element('p', { className: 'suave' });
  done.setAttribute('role', 'status');
  const button = element('button', { type: 'submit', text: 'Guardar' });
  const form = element(
    'form',
    { className: 'tarjeta' },
    element('h3', { text: 'Atender' }),
    element('fieldset', {}, element('legend', { text: 'Estado' }), ...options),
    isMessage && element('label', { htmlFor: 'respuesta', text: 'Respuesta para la persona' }),
    reply,
    isMessage &&
      element('p', {
        className: 'suave',
        text: item.repliedAt
          ? `Respondiste el ${describeDate(item.repliedAt)}. La persona la lee en la app, en Escríbenos.`
          : 'La persona la leerá en la app, en Escríbenos. Por ahora no le llega una notificación.',
      }),
    element('label', { htmlFor: 'nota', text: 'Nota interna' }),
    note,
    element('p', { className: 'suave', text: 'La nota solo se ve en este panel.' }),
    error,
    element('div', { className: 'acciones' }, button, done),
  );
  form.addEventListener('input', () => {
    done.textContent = '';
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showError(error);
    try {
      await runButton(button, async () => {
        const body = { status: new FormData(form).get('estado'), note: note.value };
        if (reply) body.reply = reply.value;
        await callPanel('caso', { id: item.id, body });
        done.textContent = 'Guardado.';
        await loadCases();
      });
    } catch (cause) {
      handleError(cause, error);
    }
  });
  return form;
}

async function openCase(id) {
  state.openId = id;
  renderList();
  clearDetail('Cargando…');
  byId('panel').classList.add('con-caso');
  const back = element('button', {
    type: 'button',
    className: 'texto volver',
    text: 'Volver a la lista',
    onclick: closeCase,
  });
  try {
    const item = await (await callPanel('caso', { id })).json();
    // Mientras llegaba se pudo abrir otro caso.
    if (state.openId !== id) return;
    const isMessage = item.type === 'mensaje';
    const title = element('h2', {
      tabIndex: -1,
      text: isMessage
        ? messageKinds[item.kind]
        : `Reporte de ${reportKinds[item.kind].toLowerCase()}`,
    });
    const parts = isMessage
      ? [
          card(
            'Mensaje',
            element('p', { className: 'mensaje', text: item.text }),
            element('p', { className: 'suave', text: describeDate(item.createdAt) }),
          ),
          renderForm(item),
          renderPerson('Quién escribió', item.person),
        ]
      : [
          card(
            count(item.reports.length, 'persona lo reportó', 'personas lo reportaron'),
            element(
              'ul',
              { className: 'reportes' },
              ...item.reports.map(({ name, reason, createdAt }) =>
                element(
                  'li',
                  { className: 'linea' },
                  element('b', { text: reasons[reason] }),
                  element('span', {
                    className: 'suave',
                    text: `${name || 'Sin nombre'}, ${describeDate(createdAt)}`,
                  }),
                ),
              ),
            ),
          ),
          renderTarget(item),
          renderPerson('Persona reportada', item.person),
          renderForm(item),
        ];
    byId('detalle').replaceChildren(back, title, ...parts);
    byId('detalle').scrollTop = 0;
    title.focus({ preventScroll: true });
  } catch (error) {
    if (state.openId !== id) return;
    const message = element('p', { className: 'error' });
    byId('detalle').replaceChildren(back, message);
    handleError(error, message);
  }
}

function closeCase() {
  state.openId = null;
  clearDetail();
  byId('panel').classList.remove('con-caso');
  renderList();
}

byId('formulario').addEventListener('submit', async (event) => {
  event.preventDefault();
  showError(byId('error-entrada'));
  try {
    await runButton(byId('entrar'), async () => {
      await signIn(byId('correo').value.trim(), byId('clave').value);
      await loadCases();
      byId('formulario').reset();
    });
  } catch (error) {
    closeSession();
    showError(byId('error-entrada'), describeError(error));
  }
});
byId('salir').addEventListener('click', () => showSignIn());
byId('tipo').addEventListener('change', (event) => {
  state.type = event.target.value;
  renderList();
});
byId('actualizar').addEventListener('click', async () => {
  try {
    await runButton(byId('actualizar'), loadCases);
  } catch (error) {
    handleError(error, byId('error-lista'));
  }
});

if (sessionStorage.getItem(SESSION)) {
  loadCases().catch((error) => showSignIn(describeError(error)));
} else showSignIn();
