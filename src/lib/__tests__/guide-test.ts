import { getGuide, isShy } from '../guide';
import type { Behavior, Post } from '../posts';

const pet = (changes: Partial<Post> = {}) => ({
  name: 'Milo',
  species: 'perro' as Post['species'],
  sex: 'macho' as Post['sex'],
  behavior: null as Behavior | null,
  ...changes,
});
const ids = (changes: Partial<Post>) => getGuide(pet(changes)).steps.map(({ id }) => id);
const species = ['perro', 'gato', 'otra'] as const;
const behaviors = ['mansa', 'asustadiza', 'no-perseguir', null] as const;

it('toda guía incluye publicar, avisar en la cuadra, el cartel y los refugios, sin repetir', () => {
  for (const kind of species) {
    for (const behavior of behaviors) {
      const steps = ids({ species: kind, behavior });
      expect(steps).toEqual(expect.arrayContaining(['publicar', 'cuadra', 'cartel', 'refugios']));
      expect(new Set(steps).size).toBe(steps.length);
    }
  }
});

it('a un perro se le busca en la calle y a un gato en los escondites', () => {
  expect(ids({ species: 'perro' })[0]).toBe('calles');
  expect(ids({ species: 'gato' })).toEqual(expect.arrayContaining(['casa', 'escondites', 'noche']));
  expect(ids({ species: 'gato' })).not.toContain('calles');
  expect(ids({ species: 'otra' })).toContain('jaula');
});

it('una asustadiza y una que no se debe perseguir tienen la misma guía', () => {
  for (const kind of species) {
    expect(getGuide(pet({ species: kind, behavior: 'no-perseguir' }))).toEqual(
      getGuide(pet({ species: kind, behavior: 'asustadiza' })),
    );
  }
  expect(ids({ behavior: 'asustadiza' })[0]).toBe('no-perseguir');
  expect(isShy(pet({ behavior: 'mansa' }))).toBe(false);
});

it('usa el nombre y el sexo de la mascota', () => {
  const text = (changes: Partial<Post>) => JSON.stringify(getGuide(pet(changes)));
  expect(text({ behavior: 'asustadiza' })).toContain('no lo persigan');
  expect(text({ behavior: 'asustadiza', sex: 'hembra' })).toContain('no la persigan');
  expect(text({ name: '' })).toContain('Llama a tu mascota');
  expect(text({ species: 'gato' })).toContain('Llámalo bajito');
});
