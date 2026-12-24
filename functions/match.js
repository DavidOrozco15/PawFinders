// PUB-08: reglas para saber si una mascota encontrada puede ser una perdida. Las usan la app y las
// funciones del servidor, para que las dos partes comparen igual.
import { getDistance } from './zone.js';

/**
 * @typedef {import('./public-post.js').PetKind} PetKind
 * @typedef {PetKind & { location: import('./zone.js').Coords, date: Date }} Sighted
 */

/** Hasta dónde y desde cuándo se buscan parecidas. */
export const SIMILAR_KM = 5;
export const SIMILAR_DAYS = 30;
export const DAY = 24 * 60 * 60 * 1000;

/**
 * Sin mayúsculas ni tildes.
 * @param {string} text
 */
export const simplify = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es');

/**
 * Raíz de cada palabra, para que "Negra con blanco" coincida con "negro".
 * @param {string} text
 */
const getRoots = (text) =>
  simplify(text)
    .split(/[^a-z]+/)
    .filter((word) => word.length > 2)
    .map((word) => word.replace(/(?:[ao]s?|s)$/, ''));

/** Cada persona llama distinto al mismo color. Los que quedan entre dos cuentan para los dos. */
const colorFamilies = {
  cafe: 'cafe marron marrone chocolate carmelit castan canel miel haban atigrad barcin rayad',
  amarillo: 'amarill naranj dorad golden mon beige crem rubi miel canel atigrad barcin rayad',
  gris: 'gri grise platead ceniz plom azul atigrad barcin rayad',
  negro: 'negr tricolor carey calic',
  blanco: 'blanc crem tricolor calic',
};
const familiesByRoot = new Map();
for (const [family, roots] of Object.entries(colorFamilies)) {
  for (const root of roots.split(' ')) {
    familiesByRoot.set(root, [...(familiesByRoot.get(root) ?? []), family]);
  }
}
/** Acompañan al color y no dicen cuál es. */
const fillers = new Set(
  (
    'con del l un par por que clar oscur manch manchit pat patic pech col cabez orej car lom panz tod ' +
    'color pel ray punt poc parte collar'
  ).split(' '),
);

/**
 * @param {string} text
 * @returns {string[]}
 */
const getColors = (text) =>
  getRoots(text)
    .filter((root) => !fillers.has(root))
    .flatMap((root) => familiesByRoot.get(root) ?? [root]);

/**
 * `null` si falta el dato en alguna de las dos.
 * @param {string[]} a
 * @param {string[]} b
 */
const shareAny = (a, b) =>
  a.length > 0 && b.length > 0 ? a.some((item) => b.includes(item)) : null;

/**
 * Si coinciden el color y el sexo. `null` es que alguna de las dos no lo dice.
 * @param {Pick<PetKind, 'color' | 'sex'>} a
 * @param {Pick<PetKind, 'color' | 'sex'>} b
 */
export const compareTraits = (a, b) => ({
  color: shareAny(getColors(a.color), getColors(b.color)),
  sex: a.sex && b.sex ? a.sex === b.sex : null,
});

/**
 * Misma especie, cerca y en fechas posibles. La hora de la pérdida es aproximada: vale que haya
 * aparecido hasta un día antes.
 * @param {Sighted} lost
 * @param {Sighted} found
 */
export function isPossible(lost, found) {
  const days = (found.date.getTime() - lost.date.getTime()) / DAY;
  return (
    lost.species === found.species &&
    days >= -1 &&
    days <= SIMILAR_DAYS &&
    getDistance(lost.location, found.location) <= SIMILAR_KM * 1000
  );
}

/**
 * Se parecen lo suficiente para avisarle al dueño. El color no puede ser otro. El sexo distinto se
 * perdona si el color coincide, porque en la calle es fácil equivocarse.
 * @param {Sighted} lost
 * @param {Sighted} found
 */
export function isMatch(lost, found) {
  if (!isPossible(lost, found)) return false;
  // En "otra", la raza dice qué animal es: un loro no es un conejo.
  if (lost.species === 'otra' && shareAny(getRoots(lost.breed), getRoots(found.breed)) === false) {
    return false;
  }
  const { color, sex } = compareTraits(lost, found);
  return color === null ? sex !== false : color;
}
