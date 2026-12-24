import { getErrorCode } from './auth-errors';

const DEADLINE = 20_000;

/** Error cuyo mensaje se le puede mostrar a la persona. */
export class UserError extends Error {}

/**
 * Sin internet, Firestore deja el cambio en espera y su promesa no termina nunca.
 * Pasado el plazo se avisa; repetir el guardado es seguro porque escribe el mismo documento.
 */
export async function withDeadline<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject({ code: 'deadline-exceeded' }), DEADLINE);
  });
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

const connectionErrors = [
  'deadline-exceeded',
  'unavailable',
  'storage/retry-limit-exceeded',
  'auth/network-request-failed',
];

export const isConnectionError = (error: unknown) => connectionErrors.includes(getErrorCode(error));

export function getSaveErrorMessage(error: unknown): string {
  if (error instanceof UserError) return error.message;
  if (isConnectionError(error)) {
    return __DEV__
      ? 'No pudimos guardar. Revisa que los emuladores estén prendidos y que el teléfono use la misma red wifi.'
      : 'No pudimos guardar. Revisa tu conexión a internet y vuelve a intentar.';
  }
  return 'Algo falló de nuestro lado. Vuelve a intentar en un momento.';
}
