/** CTA-02: devuelve qué corregir en el correo, o `null` si está bien. */
export function getEmailError(value: string): string | null {
  const email = value.trim();
  if (!email) return 'Escribe tu correo';
  if (/\s/.test(email)) return 'El correo no puede tener espacios';
  const parts = email.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return 'Escribe el correo completo, por ejemplo nombre@correo.com';
  }
  if (!/\.[^.]{2,}$/.test(parts[1])) return 'Falta el final del correo, por ejemplo .com';
  if (parts[1].split('.').includes('')) return 'Revisa los puntos del correo';
  return null;
}

/** SEG-02: requisitos de la contraseña, en el orden en que se muestran. */
export function getPasswordChecks(password: string) {
  return [
    { label: '8 caracteres o más', missing: 'le faltan caracteres', met: password.length >= 8 },
    {
      label: 'Una letra mayúscula',
      missing: 'le falta una mayúscula',
      met: /\p{Lu}/u.test(password),
    },
    { label: 'Un número', missing: 'le falta un número', met: /[0-9]/.test(password) },
  ];
}

export function getPasswordError(password: string): string | null {
  if (!password) return 'Escribe una contraseña';
  const failed = getPasswordChecks(password).find((check) => !check.met);
  return failed ? `A tu contraseña ${failed.missing}` : null;
}
