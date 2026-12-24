import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const getFolder = () => new Directory(Paths.document, 'pendientes');

/**
 * Copia la foto fuera de la caché, que el teléfono puede vaciar antes de que vuelva internet.
 * En el navegador, que solo sirve para probar, se queda donde está.
 */
export async function keepPhoto(uri: string, name: string): Promise<string> {
  if (Platform.OS === 'web') return uri;
  try {
    const folder = getFolder();
    folder.create({ intermediates: true, idempotent: true });
    const copy = new File(folder, `${name}.jpg`);
    if (copy.uri === uri) return uri;
    await new File(uri).copy(copy, { overwrite: true });
    return copy.uri;
  } catch {
    return uri;
  }
}

/** Borra la copia cuando el reporte ya se envió o se descartó. */
export function dropPhoto(name: string) {
  if (Platform.OS === 'web') return;
  try {
    const copy = new File(getFolder(), `${name}.jpg`);
    if (copy.exists) copy.delete();
  } catch {
    // Solo queda un archivo sin usar en el teléfono.
  }
}
