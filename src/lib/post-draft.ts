import type { Coords } from './location';
import type { Pet, Sex, Species } from './pets';
import { toPhotoDrafts } from './photo-list';
import type { PhotoDraft } from './photos';
import { createPostId, type Behavior, type NewPost } from './posts';
import { createStoredValue } from './stored-value';

/** Reporte sin publicar. Se guarda en el teléfono para no perderlo si la app se cierra. */
export type PostDraft = {
  /** Identificador de la publicación. No cambia entre intentos para no repetirla. */
  id: string;
  petId: string | null;
  /** La principal va de primera. */
  photos: PhotoDraft[];
  /** Copias de las primeras fotos, que ya subió un intento anterior. */
  uploadedPhotos: string[];
  name: string;
  species: Species | null;
  breed: string;
  color: string;
  sex: Sex | null;
  location: Coords | null;
  place: string;
  /** La persona escribió el lugar, así que el mapa ya no lo cambia. */
  placeEdited: boolean;
  /** En milisegundos, para guardarlo como texto. */
  lostAt: number;
  description: string;
  behavior: Behavior | null;
  /** PUB-08: solo existe si alguien encontró a la mascota y busca a su familia. */
  secretSign?: string;
};

export const isFoundDraft = ({ secretSign }: Pick<PostDraft, 'secretSign'>) =>
  secretSign !== undefined;

/** Antes, un borrador tenía una sola foto. */
type OldDraft = { photo?: PhotoDraft; uploadedPhoto?: string | null };

export function upgradeDraft({ photo, uploadedPhoto, ...draft }: PostDraft & OldDraft): PostDraft {
  return photo
    ? {
        ...draft,
        photos: photo.uri || photo.path ? [photo] : [],
        uploadedPhotos: uploadedPhoto ? [uploadedPhoto] : [],
      }
    : draft;
}

const upgradeSaved = (draft: PostDraft | null) => draft && upgradeDraft(draft);

type Store = ReturnType<typeof createStoredValue<PostDraft | null>>;
const lostStore: Store = createStoredValue('borrador', null, upgradeSaved);
/** Va aparte: buscar a la familia de una mascota no borra el reporte de la propia. */
const foundStore: Store = createStoredValue('borrador-encontrada', null, upgradeSaved);
const getStore = (draft: PostDraft) => (isFoundDraft(draft) ? foundStore : lostStore);

const emptyDraft = () => ({
  id: createPostId(),
  petId: null,
  photos: [],
  uploadedPhotos: [],
  name: '',
  species: null,
  breed: '',
  color: '',
  sex: null,
  location: null,
  place: '',
  placeEdited: false,
  lostAt: Date.now(),
  description: '',
  behavior: null,
});

/** PUB-04: con una ficha, el borrador empieza con sus datos. La seña secreta nunca se copia. */
export function startDraft(uid: string, pet?: Pet): PostDraft {
  const draft: PostDraft = {
    ...emptyDraft(),
    ...(pet && {
      petId: pet.id,
      photos: toPhotoDrafts(pet),
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      color: pet.color,
      sex: pet.sex,
      description: pet.marks,
    }),
  };
  lostStore.save(uid, draft);
  return draft;
}

/** PUB-08: mascota encontrada sin reporte. */
export const startFoundDraft = (uid: string) =>
  foundStore.save(uid, { ...emptyDraft(), secretSign: '' });

export const clearDraft = (uid: string) => lostStore.save(uid, null);
export const clearFoundDraft = (uid: string) => foundStore.save(uid, null);

/** Vuelve a abrir un reporte que estaba por enviarse. */
export const restoreDraft = (uid: string, draft: PostDraft) => getStore(draft).save(uid, draft);

/** Cambia el borrador abierto. */
function changeDraft(store: Store, changes: Partial<PostDraft>) {
  const { uid, value } = store.get();
  if (uid && value) store.save(uid, { ...value, ...changes });
}

export const updateDraft = (changes: Partial<PostDraft>) => changeDraft(lostStore, changes);
export const updateFoundDraft = (changes: Partial<PostDraft>) => changeDraft(foundStore, changes);

/** El formulario de una encontrada abre su borrador al entrar: vacío, no hay nada que perder. */
export const isFoundStarted = (draft: PostDraft) =>
  hasPhoto(draft) ||
  Boolean(draft.species ?? draft.location) ||
  [draft.color, draft.description, draft.secretSign].some((text) => text?.trim());

/** Cambia o cierra el borrador abierto del mismo tipo que `draft`. */
export const changeSameDraft = (draft: PostDraft, changes: Partial<PostDraft>) =>
  changeDraft(getStore(draft), changes);
export const clearSameDraft = (uid: string, draft: PostDraft) => getStore(draft).save(uid, null);

/** Lugar que encontró el teléfono. No reemplaza lo que la persona haya escrito mientras tanto. */
export function suggestPlace(place: string) {
  if (!lostStore.get().value?.placeEdited) updateDraft({ place });
}

export const hasPhoto = ({ photos }: Pick<PostDraft, 'photos'>) => photos.length > 0;

/** Paso donde quedó el borrador. */
export function getNextStep(draft: PostDraft) {
  if (isFoundDraft(draft)) return '/publicar/encontrada' as const;
  if (!hasPhoto(draft) || !draft.species) return '/publicar/datos' as const;
  return draft.location ? ('/publicar/detalles' as const) : ('/publicar/lugar' as const);
}

/** Datos para publicar, o `null` si falta alguno obligatorio. */
export function toNewPost({ species, location, ...draft }: PostDraft): NewPost | null {
  if (!species || !location || !hasPhoto(draft)) return null;
  return {
    id: draft.id,
    petId: draft.petId,
    photos: draft.photos,
    name: draft.name.trim(),
    species,
    breed: draft.breed.trim(),
    color: draft.color.trim(),
    sex: draft.sex,
    location,
    place: draft.place.trim(),
    lostAt: new Date(draft.lostAt),
    description: draft.description.trim(),
    behavior: draft.behavior,
    secretSign: draft.secretSign?.trim() ?? null,
  };
}

/** `draft` es `null` si no hay un reporte empezado. */
export function usePostDraft() {
  const { loaded, value: draft } = lostStore.use();
  return { loaded, draft };
}

export function useFoundDraft() {
  const { loaded, value: draft } = foundStore.use();
  return { loaded, draft };
}
