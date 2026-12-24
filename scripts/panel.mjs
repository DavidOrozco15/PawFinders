// Da o quita el permiso para entrar al panel web. Solo funciona con los emuladores de este computador.
// Uso: npm run panel:permiso tu@correo.com, y para quitarlo, npm run panel:permiso tu@correo.com quitar
const PROJECT = 'demo-pawfinders';
const AUTH = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`;
/** Solo los emuladores aceptan esta clave. */
const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

async function request(path, options) {
  const response = await fetch(`${AUTH}${path}`, {
    headers,
    signal: AbortSignal.timeout(20_000),
    ...options,
  });
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return response.json();
}

try {
  const [email = '', action] = process.argv.slice(2);
  const { users = [] } = await request(':batchGet?maxResults=1000');
  const user = users.find((item) => item.email?.toLowerCase() === email.trim().toLowerCase());
  if (!user) {
    const known = users.map((item) => `  ${item.email}`).join('\n');
    throw new Error(
      `${email ? `No hay una cuenta con el correo ${email}.` : 'Escribe el correo de tu cuenta después del comando.'}\n` +
        (known ? `Cuentas en este computador:\n${known}` : 'Primero crea tu cuenta en la app.'),
    );
  }
  if (!user.emailVerified) {
    throw new Error('Falta confirmar el correo de esa cuenta. Corre: npm run confirmar');
  }
  const { admin, ...others } = JSON.parse(user.customAttributes || '{}');
  const allowed = action !== 'quitar';
  await request(':update', {
    method: 'POST',
    body: JSON.stringify({
      localId: user.localId,
      customAttributes: JSON.stringify(allowed ? { ...others, admin: true } : others),
      // Quitar el permiso también cierra las sesiones abiertas.
      ...(allowed ? {} : { validSince: String(Math.floor(Date.now() / 1000)) }),
    }),
  });
  console.log(
    allowed
      ? `Listo: ${user.email} ya puede entrar al panel, con la misma contraseña de la app.\nÁbrelo en http://localhost:5000/panel`
      : `Listo: ${user.email} ya no puede entrar al panel.${admin ? '' : ' No tenía permiso.'}`,
  );
} catch (error) {
  console.error(
    error.message === 'fetch failed'
      ? 'Los emuladores están apagados. Préndelos en otra ventana con: npm run emulators'
      : error.message,
  );
  process.exitCode = 1;
}
