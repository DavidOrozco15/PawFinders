import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { storage } from './firebase';
import { UserError } from './saving';

/** SEG-07. El servidor repite este límite en `firebase/storage.rules`. */
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 1600;

export type PhotoSource = 'camara' | 'galeria';

/** Foto de un formulario: `path` es la guardada y `uri`, una nueva que aún no se sube. */
export type PhotoDraft = { path: string | null; uri: string | null };

/**
 * EST-01: devuelve las fotos elegidas, `amount` como máximo, `null` si la persona no eligió o `sin-permiso`.
 * La galería no necesita permiso: Android e iOS solo entregan lo que la persona elige.
 */
export async function openPicker(
  source: PhotoSource,
  amount = 1,
): Promise<{ uris: string[] } | null | 'sin-permiso'> {
  if (source === 'camara') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'sin-permiso';
  }
  const result =
    source === 'camara'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: amount > 1,
          selectionLimit: amount,
          orderedSelection: true,
        });
  // Los Android viejos no aplican el límite.
  return result.canceled
    ? null
    : { uris: result.assets.slice(0, amount).map((asset) => asset.uri) };
}

export async function isCameraAllowed() {
  return (await ImagePicker.getCameraPermissionsAsync()).granted;
}

/**
 * Convierte cualquier foto en un JPG liviano. Al volver a codificarla también se pierde
 * el lugar donde se tomó, que los teléfonos guardan dentro del archivo.
 */
export async function preparePhoto(uri: string): Promise<string> {
  try {
    const image = await ImageManipulator.manipulate(uri, {
      maxWidth: MAX_SIDE,
      maxHeight: MAX_SIDE,
    }).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    return saved.uri;
  } catch {
    throw new UserError('No pudimos abrir esa foto. Elige otra en JPG o PNG.');
  }
}

/** El `fetch` de Expo no crea los Blob nativos que Firebase necesita para subir archivos. */
function readFile(uri: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.responseType = 'blob';
    request.onload = () => resolve(request.response);
    request.onerror = () => reject(new UserError('No pudimos leer la foto. Elígela otra vez.'));
    request.open('GET', uri);
    request.send();
  });
}

/** Sube la foto si es nueva y devuelve la ruta que se guarda en la ficha o en el perfil. */
export async function storePhoto(folder: string, { path, uri }: PhotoDraft) {
  if (!uri) return path;
  const file = await readFile(uri);
  if (file.size >= MAX_BYTES) throw new UserError('La foto pesa más de 5 MB. Elige otra.');
  // Cada foto usa un nombre nuevo para que ningún teléfono muestre la anterior.
  const newPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  await uploadBytes(ref(storage, newPath), file, { contentType: 'image/jpeg' });
  return newPath;
}

/**
 * Sube, una por una, las fotos nuevas y devuelve todas las rutas en el mismo orden. `uploaded` son
 * las primeras que ya subió un intento anterior.
 */
export async function storePhotos(
  folder: string,
  photos: PhotoDraft[],
  uploaded: string[] = [],
  onUploaded: (paths: string[]) => void = () => {},
) {
  const paths = [...uploaded];
  for (const photo of photos.slice(uploaded.length)) {
    const path = await storePhoto(folder, photo);
    if (!path) continue;
    paths.push(path);
    onUploaded([...paths]);
  }
  return paths;
}

/** Si falla solo queda un archivo sin usar, que se irá al borrar la cuenta. */
export function deletePhoto(path: string | null) {
  if (path) deleteObject(ref(storage, path)).catch(() => {});
}

/** Borra las que estaban guardadas y ya no se usan. */
export const deleteUnused = (previous: string[], current: string[]) =>
  previous.filter((path) => !current.includes(path)).forEach(deletePhoto);

const urls = new Map<string, Promise<string>>();

export function getPhotoUrl(path: string): Promise<string> {
  const known = urls.get(path);
  if (known) return known;
  const url = getDownloadURL(ref(storage, path));
  urls.set(path, url);
  url.catch(() => urls.delete(path));
  return url;
}
