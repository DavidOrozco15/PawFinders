import { GoogleAuthProvider, signInWithCredential, type User } from 'firebase/auth';

import { auth } from './firebase';

/**
 * Por ahora solo hay cuentas de Google inventadas, que aceptan los emuladores. El Google real necesita
 * la app instalada: hasta conectarlo, una versión publicada no muestra el botón.
 */
export const googleAvailable = __DEV__;

export const getGoogleCredential = (token: string) => GoogleAuthProvider.credential(token);

/** Entra con Google. Si es la primera vez, Firebase crea la cuenta con el correo ya confirmado. */
export async function signInWithGoogle(token: string) {
  await signInWithCredential(auth, getGoogleCredential(token));
}

/** `true` si la cuenta entra con Google. También puede tener contraseña. */
export const usesGoogle = (user: Pick<User, 'providerData'>) =>
  user.providerData.some(({ providerId }) => providerId === GoogleAuthProvider.PROVIDER_ID);
