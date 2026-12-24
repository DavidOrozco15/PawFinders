import { describePet, getSpeciesName, matchSex } from '../../functions/public-post.js';

import type { Pet, PetData } from './pets';
import type { Behavior, Post } from './posts';

export { describePet, getSpeciesName, matchSex };

export const speciesOptions = [
  { value: 'perro', label: 'Perro' },
  { value: 'gato', label: 'Gato' },
  { value: 'otra', label: 'Otra' },
] as const;

export const sexOptions = [
  { value: 'macho', label: 'Macho' },
  { value: 'hembra', label: 'Hembra' },
] as const;

/** "Perdido" o "Perdida": sin el sexo se habla de la mascota. */
export const getLostLabel = (sex: PetData['sex']) => (sex === 'macho' ? 'Perdido' : 'Perdida');

/** Sigue buscando a la mascota o a su familia. */
export const isActive = ({ status }: Pick<Post, 'status'>) =>
  status === 'perdida' || status === 'encontrada';

/** "Perdida", "Encontrada", "Retirada" o "En casa", según el sexo. */
export const getStatusLabel = ({ status, sex }: Pick<Post, 'status' | 'sex'>) =>
  status === 'en-casa'
    ? 'En casa'
    : matchSex(sex, { perdida: 'Perdida', encontrada: 'Encontrada', retirada: 'Retirada' }[status]);

/** Nombre de una publicación. Una encontrada no lo tiene: pregunta por su familia. */
export const getPostTitle = ({ name, status, sex }: Pick<Post, 'name' | 'status' | 'sex'>) =>
  name || (status === 'encontrada' ? `¿Es ${matchSex(sex, 'tuya')}?` : 'Sin nombre');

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

export const getPhotoLabel = (pet: Pick<Pet, 'name'>) => `Foto de ${pet.name}`;

export const behaviorOptions = [
  { value: 'mansa', label: 'Es mansa' },
  { value: 'asustadiza', label: 'Es asustadiza' },
  { value: 'no-perseguir', label: 'No perseguir' },
] as const;

/** "Es asustadizo" si se sabe que es macho. */
export function describeBehavior(behavior: Behavior | null, sex: PetData['sex']): string | null {
  const label = behaviorOptions.find(({ value }) => value === behavior)?.label ?? null;
  return sex === 'macho' && label ? label.replace(/a$/, 'o') : label;
}
