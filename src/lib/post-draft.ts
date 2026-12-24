import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import type { Coords } from './location';
import type { Pet, Sex, Species } from './pets';
import type { PhotoDraft } from './photos';
import { createPostId, type Behavior } from './posts';
import { useSession } from './session';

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

type State = { uid: string | null; loaded: boolean; draft: PostDraft | null };

let state: State = { uid: null, loaded: false, draft: null };
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function setState(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

const getStorageKey = (uid: string) => `borrador:${uid}`;

async function load(uid: string) {
  if (state.uid === uid) return;
  setState({ uid, loaded: false, draft: null });
  const saved = await AsyncStorage.getItem(getStorageKey(uid)).catch(() => null);
  if (state.uid !== uid || state.loaded) return;
  setState({ uid, loaded: true, draft: saved ? (JSON.parse(saved) as PostDraft) : null });
}

function save(uid: string, draft: PostDraft | null) {
  setState({ uid, loaded: true, draft });
  const key = getStorageKey(uid);
  const work = draft
    ? AsyncStorage.setItem(key, JSON.stringify(draft))
    : AsyncStorage.removeItem(key);
  work.catch(() => {
    // El reporte sigue en memoria mientras la app esté abierta.
  });
}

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
  save(uid, draft);
  return draft;
}

export const clearDraft = (uid: string) => save(uid, null);

/** Cambia el borrador abierto. */
export function updateDraft(changes: Partial<PostDraft>) {
  if (state.uid && state.draft) save(state.uid, { ...state.draft, ...changes });
}

/** Lugar que encontró el teléfono. No reemplaza lo que la persona haya escrito mientras tanto. */
export function suggestPlace(place: string) {
  if (!state.draft?.placeEdited) updateDraft({ place });
}

export const hasPhoto = ({ photo }: PostDraft) => Boolean(photo.uri ?? photo.path);

/** Paso donde quedó el borrador. */
export function getNextStep(draft: PostDraft) {
  if (!hasPhoto(draft) || !draft.species) return '/publicar/datos' as const;
  return draft.location ? ('/publicar/detalles' as const) : ('/publicar/lugar' as const);
}

/** `draft` es `null` si no hay un reporte empezado. */
export function usePostDraft(): Pick<State, 'loaded' | 'draft'> {
  const uid = useSession().user?.uid;
  useEffect(() => {
    if (uid) load(uid);
  }, [uid]);
  const current = useSyncExternalStore(subscribe, () => state);
  return current.uid === uid ? current : { loaded: false, draft: null };
}
