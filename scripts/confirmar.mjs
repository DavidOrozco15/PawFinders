// Confirma los correos de las cuentas de prueba, como si se abriera el enlace de cada uno.
const CODES = 'http://127.0.0.1:9099/emulator/v1/projects/demo-pawfinders/oobCodes';

try {
  const { oobCodes = [] } = await (await fetch(CODES)).json();
  const pending = oobCodes.filter(({ requestType }) => requestType === 'VERIFY_EMAIL');
  const confirmed = new Set();
  for (const { email, oobCode } of pending) {
    const link = `http://127.0.0.1:9099/emulator/action?mode=verifyEmail&oobCode=${oobCode}&apiKey=demo-key`;
    if ((await fetch(link)).ok) confirmed.add(email);
  }
  for (const email of confirmed) console.log(`Listo: ${email} ya está confirmado.`);
  console.log(
    confirmed.size > 0
      ? 'Toca "Ya lo confirmé" en la app.'
      : 'No hay correos por confirmar. En la app, toca "Enviar otro enlace" y repite este comando.',
  );
  process.exitCode = confirmed.size > 0 ? 0 : 1;
} catch (error) {
  console.error(
    error.message === 'fetch failed'
      ? 'Los emuladores están apagados. Préndelos en otra ventana con: npm run emulators'
      : error.message,
  );
  process.exitCode = 1;
}
