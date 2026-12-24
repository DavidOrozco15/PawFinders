// PER-04: borra la cuenta sin la app. La contraseña va directo a Firebase, nunca a nuestro servidor.
const byId = (id) => document.getElementById(id);
const message = byId('mensaje');

/** Con los emuladores la página sale por http, y las cuentas están en otro puerto del computador. */
async function getAuthService() {
  if (location.protocol === 'http:') {
    return {
      url: `http://${location.hostname}:9099/identitytoolkit.googleapis.com/v1`,
      key: 'demo-key',
    };
  }
  // Firebase Hosting publica aquí la configuración del proyecto.
  const { apiKey } = await (await fetch('/__/firebase/init.json')).json();
  return { url: 'https://identitytoolkit.googleapis.com/v1', key: apiKey };
}

async function callAuth(action, body) {
  const { url, key } = await getAuthService();
  const response = await fetch(`${url}/accounts:${action}?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'es' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? '');
  return data;
}

function describeError(error) {
  const code = String(error.message);
  if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/.test(code)) {
    return 'El correo o la contraseña no coinciden.';
  }
  if (code.includes('TOO_MANY_ATTEMPTS')) {
    return 'Hubo demasiados intentos. Espera un rato y vuelve a intentar.';
  }
  if (code.includes('USER_DISABLED')) return 'Esta cuenta está bloqueada.';
  return 'No pudimos terminar. Revisa tu conexión y vuelve a intentar.';
}

function show(text, good = false) {
  message.textContent = text;
  message.classList.toggle('bien', good);
  message.hidden = !text;
}

/** Evita que se envíe dos veces y muestra qué falló. */
async function run(button, action) {
  const label = button.textContent;
  show('');
  byId('borrar').disabled = byId('olvide').disabled = true;
  button.textContent = 'Un momento…';
  try {
    await action();
  } catch (error) {
    show(describeError(error));
  }
  button.textContent = label;
  byId('borrar').disabled = byId('olvide').disabled = false;
}

byId('formulario').addEventListener('submit', (event) => {
  event.preventDefault();
  run(byId('borrar'), async () => {
    const { idToken } = await callAuth('signInWithPassword', {
      email: byId('correo').value.trim(),
      password: byId('clave').value,
      returnSecureToken: true,
    });
    const response = await fetch('/borrar-cuenta/confirmar', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'web' }),
    });
    if (!response.ok) throw new Error('servidor');
    byId('formulario').reset();
    byId('pedir').hidden = true;
    byId('listo').hidden = false;
    byId('listo').querySelector('h1').focus();
  });
});

byId('olvide').addEventListener('click', () => {
  const email = byId('correo');
  if (!email.reportValidity()) return;
  run(byId('olvide'), async () => {
    try {
      await callAuth('sendOobCode', { requestType: 'PASSWORD_RESET', email: email.value.trim() });
    } catch (error) {
      // Se responde igual para no revelar qué correos tienen cuenta.
      if (!error.message.includes('EMAIL_NOT_FOUND')) throw error;
    }
    show('Si ese correo tiene una cuenta, le enviamos un enlace para cambiar la contraseña.', true);
  });
});
