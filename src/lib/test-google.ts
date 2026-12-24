/** Cuentas de Google inventadas para probar con los emuladores. */
export type TestGoogleAccount = { email: string; name: string };

export const testGoogleAccounts: TestGoogleAccount[] = [
  { name: 'Camila Rojas', email: 'camila.prueba@gmail.com' },
  { name: 'Mateo Díaz', email: 'mateo.prueba@gmail.com' },
];

/** Los emuladores aceptan estos datos en lugar del permiso firmado por Google. */
export function getTestGoogleToken({ email, name }: TestGoogleAccount): string {
  const clean = email.trim().toLowerCase();
  // `sub` identifica la cuenta: con el mismo correo se entra siempre a la misma.
  return JSON.stringify({ sub: `prueba-${clean}`, email: clean, email_verified: true, name });
}
