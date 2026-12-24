import { milo } from '@/test/fake-data';

import { describeAge, describeHealth, describePet } from '../pet-text';

describe('textos de la ficha', () => {
  it.each([
    [{}, 'Gato criollo, naranja'],
    [{ sex: 'hembra', breed: 'Siamés' }, 'Gata siamés, naranja'],
    [{ breed: '', color: '' }, 'Gato'],
    [{ species: 'otra', breed: 'Conejo', color: 'Blanco' }, 'Conejo, blanco'],
    [{ species: 'otra', breed: '', color: '' }, 'Otra especie'],
  ] as const)('describe a %j', (changes, text) => {
    expect(describePet({ ...milo, ...changes })).toBe(text);
  });

  it.each([
    [{ birthYear: 2023 }, '3 años, macho'],
    [{ birthYear: 2025 }, '1 año, macho'],
    [{ birthYear: 2026, sex: null }, 'Menos de 1 año'],
    [{ birthYear: null }, 'Macho'],
    [{ birthYear: null, sex: null }, ''],
  ] as const)('dice la edad de %j', (changes, text) => {
    expect(describeAge({ ...milo, ...changes }, 2026)).toBe(text);
  });

  it.each([
    [{}, 'Esterilizado'],
    [{ sex: 'hembra', allergies: 'pollo' }, 'Esterilizada. Alergias: pollo'],
    [{ neutered: false }, 'Sin esterilizar'],
    [{ neutered: null }, ''],
  ] as const)('resume la salud de %j', (changes, text) => {
    expect(describeHealth({ ...milo, ...changes })).toBe(text);
  });
});
