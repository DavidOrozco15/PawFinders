import { ASK_DAYS, getAskTitle, getFreshness } from '../../functions/freshness.js';
import { DAY } from '../../functions/match.js';

import { isActive, matchSex } from './pet-text';
import type { Post } from './posts';
import { describeDate } from './time-text';

/** BUS-07: hace 30 días que su dueño no dice que sigue vigente. Se guarda, pero no sale en el mapa. */
export const isOffMap = (post: Post, now = new Date()) =>
  isActive(post) && getFreshness(post, now).offMap;

export type Ask = {
  /** Cuándo se preguntó, o cuándo salió del mapa. */
  askedAt: Date;
  offMap: boolean;
  /**
   * Hay que mostrarla en Inicio y contarla como sin leer. Una semana después de salir del mapa deja de insistir:
   * puede que la persona ya no quiera seguir buscando.
   */
  urgent: boolean;
  title: string;
  detail: string;
  /** Botón para seguir. */
  keep: string;
  /** Botón para cerrar el caso. */
  close: string;
};

/** Lo que hay que preguntarle al dueño, o `null` si el reporte está al día. */
export function getAsk(post: Post, now = new Date()): Ask | null {
  const { askedAt, leavesAt, offMap } = getFreshness(post, now);
  if (!isActive(post) || !askedAt) return null;
  const found = post.status === 'encontrada';
  const la = matchSex(post.sex, 'la');
  return {
    askedAt,
    offMap,
    urgent: !offMap || now.getTime() - askedAt.getTime() < ASK_DAYS * DAY,
    title: getAskTitle(post, offMap),
    detail: offMap
      ? 'Pasaron 30 días sin que respondieras. No se borró nada, y puedes volver a mostrarla cuando quieras.'
      : `Si no respondes, sale del mapa el ${describeDate(leavesAt, now)}.`,
    keep: offMap ? 'Volver al mapa' : found ? `Sí, ${la} tengo` : 'Sí, sigo buscando',
    close: found ? `Ya ${la} entregué` : `Ya ${la} encontré`,
  };
}
