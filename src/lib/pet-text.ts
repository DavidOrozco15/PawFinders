import type { Pet, PetData } from './pets';

const speciesNames = {
  perro: { macho: 'Perro', hembra: 'Perra' },
  gato: { macho: 'Gato', hembra: 'Gata' },
} as const;

/** "Gata criolla, naranja". */
export function describePet({ species, sex, breed, color }: PetData): string {
  const details = breed.toLocaleLowerCase('es');
  const kind =
    species === 'otra'
      ? breed || 'Otra especie'
      : [speciesNames[species][sex ?? 'macho'], details].filter(Boolean).join(' ');
  return [kind, color.toLocaleLowerCase('es')].filter(Boolean).join(', ');
}

/** "3 años, macho". */
export function describeAge({ birthYear, sex }: PetData, year = new Date().getFullYear()): string {
  const age = birthYear === null ? null : getAge(birthYear, year);
  const ageText =
    age === null ? '' : age === 0 ? 'Menos de 1 año' : age === 1 ? '1 año' : `${age} años`;
  const text = [ageText, sex].filter(Boolean).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const getAge = (birthYear: number, year = new Date().getFullYear()) =>
  Math.max(0, year - birthYear);

export function describeHealth({ neutered, sex, allergies }: PetData): string {
  const ending = sex === 'hembra' ? 'a' : 'o';
  const status = neutered === null ? '' : neutered ? `Esterilizad${ending}` : `Sin esterilizar`;
  return [status, allergies && `Alergias: ${allergies}`].filter(Boolean).join('. ');
}

export const getPhotoLabel = (pet: Pet) => `Foto de ${pet.name}`;
