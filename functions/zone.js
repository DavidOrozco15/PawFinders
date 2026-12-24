// Distancias y horario de los avisos por zona. Lo usan la app y las funciones del servidor, para que
// las dos partes midan igual.

/** @typedef {{ latitude: number, longitude: number }} Coords */

const EARTH_RADIUS = 6_371_000;
/** @param {number} degrees */
const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Metros en línea recta.
 * @param {Coords} a
 * @param {Coords} b
 */
export function getDistance(a, b) {
  const latitude = toRadians(b.latitude - a.latitude);
  const longitude = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) *
      Math.cos(toRadians(b.latitude)) *
      Math.sin(longitude / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h));
}

/**
 * "menos de 100 m", "400 m", "2,1 km".
 * @param {number} meters
 */
export function describeDistance(meters) {
  if (meters < 100) return 'menos de 100 m';
  if (meters < 950) return `${Math.round(meters / 100) * 100} m`;
  const km = meters / 1000;
  return `${String(km < 9.95 ? Math.round(km * 10) / 10 : Math.round(km)).replace('.', ',')} km`;
}

/** Hasta dónde llega un reporte si su dueño no cambia el radio. */
export const DEFAULT_KM = 5;

/** Lado de cada celda, en grados: unos 11 km, más que el radio máximo de un aviso. */
const CELL = 0.1;
/** @param {number} degrees */
const toIndex = (degrees) => Math.floor(degrees / CELL + 1e-9);

/**
 * Celda del mapa donde cae un punto. Sirve para buscar zonas cercanas sin leerlas todas.
 * @param {Coords} point
 */
export const getCell = ({ latitude, longitude }) => `${toIndex(latitude)}_${toIndex(longitude)}`;

/**
 * La celda de un punto y las 8 que la rodean: ahí están todas las zonas que lo pueden alcanzar.
 * @param {Coords} point
 */
export function getCellsAround({ latitude, longitude }) {
  const steps = [-1, 0, 1];
  return steps.flatMap((north) =>
    steps.map((east) => `${toIndex(latitude) + north}_${toIndex(longitude) + east}`),
  );
}

/**
 * NOT-03: de 10 p. m. a 6 a. m., hora de Colombia.
 * @param {Date} date
 */
export function isNight(date) {
  const hour = (date.getUTCHours() + 24 - 5) % 24;
  return hour >= 22 || hour < 6;
}
