import AsyncStorage from '@react-native-async-storage/async-storage';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';

import { getAuthErrorMessage, getErrorCode } from './auth-errors';
import { auth } from './firebase';
import { requireNetwork } from './network';
import { discardPending, getPendingIds } from './outbox';
import { WEB_URL } from './post-url';
import { UserError } from './saving';

/** El servidor puede tardar si hay muchas fotos. */
const DEADLINE = 60_000;

async function confirmPassword(password: string): Promise<string> {
  const user = auth.currentUser;
  if (!user?.email) throw new UserError('Tu sesión se cerró. Entra otra vez.');
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    return await user.getIdToken();
  } catch (error) {
    const wrong = ['auth/invalid-credential', 'auth/wrong-password'].includes(getErrorCode(error));
    throw new UserError(wrong ? 'La contraseña no coincide.' : getAuthErrorMessage(error));
  }
}

/** El servidor borra todo, también lo que las reglas no dejan borrar a la persona. */
async function requestDeletion(password: string) {
  await requireNetwork();
  const token = await confirmPassword(password);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEADLINE);
  const failed = new UserError(
    'No pudimos terminar de borrar tu cuenta. Revisa tu conexión y vuelve a intentar.',
  );
  try {
    const response = await fetch(`${WEB_URL}/borrar-cuenta/confirmar`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'app' }),
      signal: controller.signal,
    });
    if (!response.ok) throw failed;
  } catch {
    throw failed;
  } finally {
    clearTimeout(timer);
  }
}

/** Borra lo que la cuenta dejó en este teléfono: borradores, reportes por enviar y ajustes. */
async function forgetOnPhone(uid: string) {
  try {
    for (const id of await getPendingIds(uid)) await discardPending(uid, id);
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((key) => key.endsWith(`:${uid}`)));
  } catch {
    // La cuenta ya no existe: lo que quede en el teléfono se va al desinstalar la app.
  }
}

/** PER-04: borra la cuenta y todo lo suyo. Se puede repetir si algo falla. */
export async function eraseAccount(uid: string, password: string) {
  await requestDeletion(password);
  await forgetOnPhone(uid);
}
