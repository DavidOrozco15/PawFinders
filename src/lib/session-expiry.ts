import AsyncStorage from '@react-native-async-storage/async-storage';

/** SEG-04: la sesión se cierra tras 30 días sin abrir la app. */
export const SESSION_DAYS = 30;

const STORAGE_KEY = 'sesion:ultimo-uso';

export function isSessionExpired(lastUse: number | null, now: number): boolean {
  return lastUse !== null && now - lastUse > SESSION_DAYS * 24 * 60 * 60 * 1000;
}

/** Anota que la app se está usando y dice si la sesión anterior ya había vencido. */
export async function registerUse(now = Date.now()): Promise<boolean> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    await AsyncStorage.setItem(STORAGE_KEY, String(now));
    return isSessionExpired(saved === null ? null : Number(saved), now);
  } catch {
    // Un fallo del almacenamiento del teléfono no debe sacar a nadie de su cuenta.
    return false;
  }
}
