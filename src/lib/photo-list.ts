import type { PhotoDraft } from './photos';

/** Fotos por mascota. El servidor repite este límite en `firebase/firestore.rules`. */
export const MAX_PHOTOS = 4;

/** PUB-08: quien cuida a una mascota encontrada no debe mostrar la seña que pide. */
export const foundPhotoHint =
  'Que se vean la cara y el collar. Deja por fuera la seña secreta, para comprobar quién es su familia.';

/** Una ficha o una publicación: la principal sale en el mapa, las listas y el cartel. */
export type WithPhotos = { photoPath: string | null; morePhotos: string[] };

const noPhoto: PhotoDraft = { path: null, uri: null };

export const getMainPhoto = (photos: PhotoDraft[]) => photos[0] ?? noPhoto;

/** Rutas de las fotos guardadas, con la principal de primera. */
export const getPhotoPaths = ({ photoPath, morePhotos }: WithPhotos) =>
  photoPath ? [photoPath, ...morePhotos] : [];

/** Las fotos guardadas, para corregirlas en un formulario. */
export const toPhotoDrafts = (item: WithPhotos): PhotoDraft[] =>
  getPhotoPaths(item).map((path) => ({ path, uri: null }));

/** "Foto de Milo", o "Foto 2 de 3 de Milo" si hay varias. */
export const describePhoto = (label: string, index: number, total: number) =>
  total > 1 ? label.replace(/^Foto/, `Foto ${index + 1} de ${total}`) : label;
