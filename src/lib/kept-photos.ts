import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const getFolder = () => new Directory(Paths.document, 'pendientes');

/**
 * Copia una foto de un reporte fuera de la caché, que el teléfono puede vaciar antes de que vuelva internet.
 * En el navegador, que solo sirve para probar, se queda donde está.
 */
export async function keepPhoto(uri: string, id: string): Promise<string> {
  if (Platform.OS === 'web') return uri;
  try {
    const folder = getFolder();
    folder.create({ intermediates: true, idempotent: true });
    if (uri.startsWith(folder.uri)) return uri;
    // Cada copia usa un nombre nuevo: al cambiar el orden, una foto no puede tapar a otra.
    const name = `${id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const copy = new File(folder, name);
    await new File(uri).copy(copy);
    return copy.uri;
  } catch {
    return uri;
  }
}

/** Borra las copias de un reporte cuando el reporte ya se envió o se descartó. */
export function dropPhotos(id: string) {
  if (Platform.OS === 'web') return;
  try {
    const folder = getFolder();
    if (!folder.exists) return;
    for (const item of folder.list()) {
      if (item instanceof File && item.name.startsWith(id)) item.delete();
    }
  } catch {
    // Solo quedan archivos sin usar en el teléfono.
  }
}
