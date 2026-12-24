/** Código de un error de Firebase, por ejemplo `auth/too-many-requests`. */
export function getErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
}

const messages: Record<string, string> = {
  'auth/email-already-in-use': 'Ya hay una cuenta con este correo. Inicia sesión.',
  'auth/invalid-email': 'Revisa el correo: no parece válido.',
  // No se dice cuál de los dos falló, para no revelar qué correos tienen cuenta.
  'auth/invalid-credential': 'El correo o la contraseña no coinciden.',
  'auth/user-not-found': 'El correo o la contraseña no coinciden.',
  'auth/wrong-password': 'El correo o la contraseña no coinciden.',
  'auth/user-disabled': 'Esta cuenta está bloqueada.',
  'auth/too-many-requests': 'Hubo demasiados intentos. Espera un rato y vuelve a intentar.',
  'auth/weak-password': 'Usa 8 caracteres o más, con una mayúscula y un número.',
  'auth/password-does-not-meet-requirements':
    'Usa 8 caracteres o más, con una mayúscula y un número.',
};

export function getAuthErrorMessage(error: unknown): string {
  const code = getErrorCode(error);
  if (code === 'auth/network-request-failed') {
    return __DEV__
      ? 'No pudimos conectarnos. Revisa que los emuladores estén prendidos y que el teléfono use la misma red wifi.'
      : 'No pudimos conectarnos. Revisa tu conexión a internet.';
  }
  return messages[code] ?? 'Algo falló de nuestro lado. Vuelve a intentar en un momento.';
}
