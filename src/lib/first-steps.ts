import { getGuide, type CatLife, type StepId } from './guide';
import type { Post } from './posts';
import { useSession } from './session';
import { createStoredValue } from './stored-value';

const nothingDone: Record<string, StepId[]> = {};
const nothingKnown: Record<string, CatLife> = {};
/** Pasos marcados en cada reporte. Solo viven en este teléfono. */
const store = createStoredValue('primeros-pasos', nothingDone);
/** Si el gato de cada reporte vive adentro o sale. Tampoco sale de este teléfono. */
const catStore = createStoredValue('vida-del-gato', nothingKnown);
// Con estos nombres, el compilador de React sabe que son hooks.
const useStore = store.use;
const useCatStore = catStore.use;

/** Si hay un reporte, publicarlo ya está hecho y no se puede desmarcar. */
const DONE: StepId = 'publicar';

/** Guía de un reporte, según su mascota, con los pasos que su dueño ya marcó. */
export function useFirstSteps(post: Post) {
  const uid = useSession().user?.uid;
  const { loaded, value } = useStore();
  const { loaded: catLoaded, value: lives } = useCatStore();
  const catLife = lives[post.id] ?? null;
  const guide = getGuide(post, catLife);
  const marked = value[post.id] ?? [];
  // Al cambiar de guía se conservan las marcas de la otra, pero no cuentan en esta.
  const done = guide.steps.map(({ id }) => id).filter((id) => id === DONE || marked.includes(id));

  const toggle = (id: StepId) => {
    if (!uid || !loaded || id === DONE) return;
    // Lee lo más nuevo: dos toques seguidos no deben pisarse.
    const saved = store.get().value;
    const before = saved[post.id] ?? [];
    const next = before.includes(id) ? before.filter((item) => item !== id) : [...before, id];
    store.save(uid, { ...saved, [post.id]: next });
  };

  const setCatLife = (life: CatLife | null) => {
    if (!uid || !catLoaded) return;
    const { [post.id]: _, ...others } = catStore.get().value;
    catStore.save(uid, life ? { ...others, [post.id]: life } : others);
  };

  return { guide, done, toggle, catLife, setCatLife };
}
