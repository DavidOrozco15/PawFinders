import { useSession } from './session';
import { createStoredValue } from './stored-value';

/** BUS-06. Falta que un veterinario revise estos consejos antes de lanzar la app. */
export const firstSteps = [
  {
    id: 'casa',
    title: 'Busca en casa y en sus escondites',
    text: 'Llama a tu mascota con calma, con su comida favorita',
  },
  {
    id: 'publicar',
    title: 'Publica el reporte en PawFinders',
    text: 'Listo: ya aparece en el mapa de todos',
  },
  {
    id: 'cuadra',
    title: 'Avisa en tu cuadra y en portería',
    text: 'Muestra la foto y pide revisar garajes',
  },
  {
    id: 'olor',
    title: 'Deja su cama o tu ropa en la puerta',
    text: 'El olor conocido le ayuda a volver',
  },
  {
    id: 'cartel',
    title: 'Pega un cartel cerca',
    text: 'Tiendas, veterinarias y parques',
  },
  {
    id: 'refugios',
    title: 'Visita refugios y veterinarias',
    text: 'Ve en persona, con una foto',
  },
] as const;

export type StepId = (typeof firstSteps)[number]['id'];

const nothingDone: Record<string, StepId[]> = {};
/** Pasos marcados en cada reporte. Solo viven en este teléfono. */
const store = createStoredValue('primeros-pasos', nothingDone);
// Con este nombre, el compilador de React sabe que es un hook.
const useStore = store.use;

/** Si hay un reporte, publicarlo ya está hecho y no se puede desmarcar. */
const DONE: StepId = 'publicar';

export function useFirstSteps(postId: string) {
  const uid = useSession().user?.uid;
  const { loaded, value } = useStore();
  const done: StepId[] = [DONE, ...(value[postId] ?? [])];
  const toggle = (id: StepId) => {
    if (!uid || !loaded || id === DONE) return;
    // Lee lo más nuevo: dos toques seguidos no deben pisarse.
    const saved = store.get().value;
    const marked = saved[postId] ?? [];
    const next = marked.includes(id) ? marked.filter((item) => item !== id) : [...marked, id];
    store.save(uid, { ...saved, [postId]: next });
  };
  return { done, toggle };
}
