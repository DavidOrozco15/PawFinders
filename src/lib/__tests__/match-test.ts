import { compareTraits, isMatch, isPossible } from '../../../functions/match.js';
import { describeMatches } from '../../../functions/messages.js';

const DAY = 24 * 60 * 60 * 1000;
const date = new Date(2026, 5, 15);
const location = { latitude: 7.1193, longitude: -73.1227 };
const luna = {
  species: 'perro',
  sex: 'hembra',
  breed: 'Golden',
  color: 'Dorada',
  location,
  date,
} as const;
const color = (a: string, b: string) =>
  compareTraits({ color: a, sex: null }, { color: b, sex: null }).color;

describe('PUB-08: cuándo una encontrada se parece a una perdida', () => {
  it.each([
    ['Negra con blanco', 'Negro'],
    ['Café claro', 'marrón oscuro'],
    ['Dorada', 'amarillo'],
    ['Naranja', 'Atigrado'],
    ['Gris', 'gata grisesita, gris'],
    ['Carmelito', 'CAFÉ'],
    ['Tricolor', 'Blanca y negra'],
  ])('%s y %s son colores parecidos', (a, b) => expect(color(a, b)).toBe(true));

  it.each([
    ['Negro', 'Blanco'],
    // "claro" y "manchas" no son el color.
    ['Café claro', 'Gris claro'],
    ['Negro con manchas', 'Dorado con manchas'],
  ])('%s y %s no', (a, b) => expect(color(a, b)).toBe(false));

  it('sin color en alguna no se sabe', () => {
    expect(color('', 'Negro')).toBeNull();
    expect(color('Negro', 'claro')).toBeNull();
  });

  it.each([
    ['igual', {}, true],
    ['de otra especie', { species: 'gato' as const }, false],
    ['de otro color', { color: 'Negra' }, false],
    ['de otro sexo y el mismo color', { sex: 'macho' as const }, true],
    ['sin color ni sexo', { color: '', sex: null }, true],
    ['sin color y de otro sexo', { color: '', sex: 'macho' as const }, false],
    ['a 6 km', { location: { ...location, latitude: location.latitude + 6 / 111 } }, false],
    ['que apareció 29 días después', { date: new Date(date.getTime() + 29 * DAY) }, true],
    ['que apareció 31 días después', { date: new Date(date.getTime() + 31 * DAY) }, false],
    ['que apareció 2 días antes', { date: new Date(date.getTime() - 2 * DAY) }, false],
  ])('una encontrada %s', (_, changes, expected) =>
    expect(isMatch(luna, { ...luna, ...changes })).toBe(expected),
  );

  it('en otras especies compara qué animal es', () => {
    const rabbit = { ...luna, species: 'otra', breed: 'Conejo', color: 'Blanco' } as const;
    expect(isMatch(rabbit, { ...rabbit, breed: 'coneja' })).toBe(true);
    expect(isMatch(rabbit, { ...rabbit, breed: 'Loro' })).toBe(false);
    expect(isPossible(rabbit, { ...rabbit, breed: 'Loro' })).toBe(true);
  });
});

describe('NOT-02: notificación de una parecida', () => {
  const match = { ...luna, lostId: 'luna', petName: 'Luna', distance: 1240 };

  it('pregunta sin afirmar que es ella', () => {
    expect(describeMatches([match])).toEqual({
      title: '¿Será Luna?',
      message: 'Encontraron: perra golden, dorada, a 1,2 km de donde se perdió. Mira la foto.',
      path: '/publicacion/luna/coincidencias',
      channel: 'mascota',
    });
  });

  it('varias a la vez son una sola', () => {
    expect(describeMatches([{ ...match, petName: '' }, match]).title).toBe(
      '2 encontradas se parecen a tu mascota',
    );
  });
});
