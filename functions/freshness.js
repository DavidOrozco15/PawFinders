// BUS-07: cada cuánto se pregunta si un reporte sigue vigente y cuándo sale del mapa. Lo usan la app, las
// funciones del servidor y el panel, para que todas las partes cuenten igual.
import { DAY } from './match.js';

/** Días entre una pregunta y la siguiente. */
export const ASK_DAYS = 7;
/** Días sin respuesta para que el reporte salga del mapa. No se borra. */
export const MAP_DAYS = 30;

/**
 * @typedef {object} Dates
 * @property {Date} createdAt
 * @property {Date | null} [updatedAt] La última vez que se editó: también prueba que sigue vigente.
 * @property {Date | null} [confirmedAt] Cuándo dijo su dueño que sigue buscando.
 */

/**
 * @param {Dates} post
 * @returns {{ askedAt: Date | null, leavesAt: Date, offMap: boolean }} `askedAt` es la última pregunta sin
 * responder, o `null` si no hay. `leavesAt` es cuándo sale del mapa, y `offMap`, si ya salió.
 */
export function getFreshness({ createdAt, updatedAt, confirmedAt }, now = new Date()) {
  const last = Math.max(...[createdAt, updatedAt, confirmedAt].map((date) => date?.getTime() ?? 0));
  const leavesAt = new Date(last + MAP_DAYS * DAY);
  if (now >= leavesAt) return { askedAt: leavesAt, leavesAt, offMap: true };
  const asks = Math.floor((now.getTime() - last) / (ASK_DAYS * DAY));
  return {
    askedAt: asks > 0 ? new Date(last + asks * ASK_DAYS * DAY) : null,
    leavesAt,
    offMap: false,
  };
}

/**
 * La pregunta, o la noticia de que ya salió del mapa. Es igual en la app y en la notificación.
 * @param {{ name: string, status: string }} post
 * @param {boolean} offMap
 */
export function getAskTitle({ name, status }, offMap) {
  const found = status === 'encontrada';
  const pet = found ? 'la mascota que encontraste' : name || 'tu mascota';
  if (offMap)
    return `${pet.charAt(0).toLocaleUpperCase('es')}${pet.slice(1)} ya no está en el mapa`;
  return found ? `¿Sigues cuidando a ${pet}?` : `¿Sigues buscando a ${pet}?`;
}
