import type { Coords } from './location';
import type { Pet, Sex, Species } from './pets';
import type { PhotoDraft } from './photos';
import { createPostId, type Behavior, type NewPost } from './posts';
import { createStoredValue } from './stored-value';

/** Reporte sin publicar. Se guarda en el teléfono para no perderlo si la app se cierra. */
export type PostDraft = {
  /** Identificador de la publicación. No cambia entre intentos para no repetirla. */
  id: string;
  petId: string | null;
  photo: PhotoDraft;
  /** Copia de la foto que ya subió un intento anterior. */
  uploadedPhoto: string | null;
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
};

const store = createStoredValue<PostDraft | null>('borrador', null);

/** PUB-04: con una ficha, el borrador empieza con sus datos. La seña secreta nunca se copia. */
export function startDraft(uid: string, pet?: Pet): PostDraft {
  const draft: PostDraft = {
    id: createPostId(),
    petId: pet?.id ?? null,
    photo: { path: pet?.photoPath ?? null, uri: null },
    uploadedPhoto: null,
    name: pet?.name ?? '',
    species: pet?.species ?? null,
    breed: pet?.breed ?? '',
    color: pet?.color ?? '',
    sex: pet?.sex ?? null,
    location: null,
    place: '',
    placeEdited: false,
    lostAt: Date.now(),
    description: pet?.marks ?? '',
    behavior: null,
  };
  store.save(uid, draft);
  return draft;
}

export const clearDraft = (uid: string) => store.save(uid, null);

/** Vuelve a abrir un reporte que estaba por enviarse. */
export const restoreDraft = (uid: string, draft: PostDraft) => store.save(uid, draft);

/** Cambia el borrador abierto. */
export function updateDraft(changes: Partial<PostDraft>) {
  const { uid, value } = store.get();
  if (uid && value) store.save(uid, { ...value, ...changes });
}

/** Lugar que encontró el teléfono. No reemplaza lo que la persona haya escrito mientras tanto. */
export function suggestPlace(place: string) {
  if (!store.get().value?.placeEdited) updateDraft({ place });
}

export const hasPhoto = ({ photo }: Pick<PostDraft, 'photo'>) => Boolean(photo.uri ?? photo.path);

/** Paso donde quedó el borrador. */
export function getNextStep(draft: PostDraft) {
  if (!hasPhoto(draft) || !draft.species) return '/publicar/datos' as const;
  return draft.location ? ('/publicar/detalles' as const) : ('/publicar/lugar' as const);
}

/** Datos para publicar, o `null` si falta alguno obligatorio. */
export function toNewPost({ species, location, ...draft }: PostDraft): NewPost | null {
  if (!species || !location || !hasPhoto(draft)) return null;
  return {
    id: draft.id,
    petId: draft.petId,
    photo: draft.photo,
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
  };
}

/** `draft` es `null` si no hay un reporte empezado. */
export function usePostDraft() {
  const { loaded, value: draft } = store.use();
  return { loaded, draft };
}
