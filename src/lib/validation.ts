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

export const getNameError = (value: string): string | null =>
  value.trim() ? null : 'Escribe tu nombre';

/** Pone las barras mientras se escribe: `25081990` queda en `25/08/1990`. */
export function formatBirthInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

/** De `25/08/1990` a `1990-08-25`, o `null` si está incompleta o el día no existe. */
export function parseBirthDate(value: string): string | null {
  const [, day, month, year] = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/) ?? [];
  if (!day) return null;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const text = `${year}-${month}-${day}`;
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(text) ? text : null;
}

/** De `1990-08-25` a `25/08/1990`. */
export const formatBirthDate = (date: string) => date.split('-').reverse().join('/');

/** CTA-02: edad para tener cuenta. Las reglas repiten esta revisión en `firebase/firestore.rules`. */
export const MIN_AGE = 18;

/** `now` cuenta con la fecha del teléfono. */
export function getBirthDateError(value: string, now = new Date()): string | null {
  if (!value) return 'Escribe tu fecha de nacimiento';
  if (value.length < 10) return 'Escribe el día, el mes y el año completos, como 25/08/1990';
  const date = parseBirthDate(value);
  if (!date) return 'Esa fecha no existe. Revisa el día y el mes';
  const [year, month, day] = date.split('-').map(Number);
  const hadBirthday =
    now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= day);
  const age = now.getFullYear() - year - (hadBirthday ? 0 : 1);
  if (year < 1900 || age < 0) return 'Revisa el año';
  return age < MIN_AGE ? `Para usar PawFinders debes tener ${MIN_AGE} años o más` : null;
}

/** PER-01: deja solo los 10 dígitos, sin espacios ni el +57. */
export const cleanPhone = (value: string) =>
  value.replace(/[\s().-]/g, '').replace(/^\+?57(?=\d{10}$)/, '');

export function getPhoneError(value: string): string | null {
  const phone = cleanPhone(value);
  if (!phone || /^(3\d{9}|60\d{8})$/.test(phone)) return null;
  return 'Escribe los 10 números del teléfono, por ejemplo 300 555 0142';
}

export const formatPhone = (phone: string) => phone.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');

export function getAgeError(value: string): string | null {
  const age = value.trim();
  if (!age || (/^\d+$/.test(age) && Number(age) <= 100)) return null;
  return 'Escribe la edad en años, solo con números';
}

export function getMicrochipError(value: string): string | null {
  const code = value.replace(/\s/g, '');
  if (!code || /^\d{9,15}$/.test(code)) return null;
  return 'El microchip tiene entre 9 y 15 números';
}

const hasPhone = (value: string) => /\d([\s.()+-]*\d){9,}/.test(value);

/** PRI-02: en un aviso, el teléfono va solo en su campo, que lleva el permiso y se puede retirar. */
export const getNoticeTextError = (value: string): string | null =>
  hasPhone(value)
    ? 'Quita el teléfono de aquí. Si quieres compartirlo, usa su propio campo.'
    : null;

/** PRI-02: una pista no comparte teléfonos. Para eso está el aviso de quien tiene a la mascota. */
export const getSightingTextError = (value: string): string | null =>
  hasPhone(value)
    ? 'Quita el teléfono. Si la mascota está contigo, vuelve y toca “Está conmigo” para compartirlo.'
    : null;

/** PRI-01: en una mascota encontrada, quien responde es su familia. */
export const getFoundTextError = (value: string): string | null =>
  hasPhone(value)
    ? 'Quita el teléfono o el número largo. Su familia te responderá por la app.'
    : null;

/**
 * PRI-01: nadie puede dejar un teléfono en un texto público. El servidor repite esta
 * revisión en `firebase/firestore.rules`.
 */
export function getPublicTextError(value: string): string | null {
  return hasPhone(value)
    ? 'Quita el teléfono o el número largo. Quien la encuentre te avisará por la app.'
    : null;
}
