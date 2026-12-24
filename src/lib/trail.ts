import type { Coords } from './location';
import { describeMatches, getOpenMatches, isMatchUnread } from './match-text';
import type { Match } from './matches';
import { getDistance } from './nearby';
import { capitalize, getFinderName, isNoticeUnread, joinNames } from './notice-text';
import type { Notice } from './notices';
import { matchSex } from './pet-text';
import type { Post } from './posts';
import type { Direction, Sighting } from './sightings';
import { describeDay, describeElapsed, describeHour, isSameDay } from './time-text';

/** Un punto del recorrido: donde se perdió, donde la vieron o donde alguien dice que la tiene. */
export type TrailPoint = { id: string; location: Coords; place: string; date: Date } & (
  { kind: 'perdida' } | { kind: 'pista'; sighting: Sighting } | { kind: 'aviso'; notice: Notice }
);

/**
 * BUS-03: empieza donde se perdió y sigue de la pista más vieja a la más nueva. La hora de la
 * pérdida es aproximada, así que una pista de un poco antes también va después.
 */
export function buildTrail(
  post: Pick<Post, 'location' | 'place' | 'lostAt'>,
  sightings: Sighting[],
  notices: Notice[],
): TrailPoint[] {
  const clues: TrailPoint[] = [
    ...sightings.map((sighting) => ({
      id: `pista-${sighting.id}`,
      kind: 'pista' as const,
      location: sighting.location,
      place: sighting.place,
      date: sighting.seenAt,
      sighting,
    })),
    ...notices.map((notice) => ({
      id: `aviso-${notice.id}`,
      kind: 'aviso' as const,
      location: notice.location,
      place: notice.place,
      date: notice.createdAt,
      notice,
    })),
  ];
  clues.sort((a, b) => a.date.getTime() - b.date.getTime());
  const { location, place, lostAt } = post;
  return [{ id: 'perdida', kind: 'perdida', location, place, date: lostAt }, ...clues];
}

/** Los avisos también cuentan: dicen dónde está ahora. */
export const countClues = (trail: TrailPoint[]) => trail.length - 1;

/** "1 pista", "3 pistas". */
export const describeClues = (amount: number) => `${amount} pista${amount === 1 ? '' : 's'}`;

/** "2 avisos, 3 pistas y 1 encontrada parecida, 1 sin ver", o `null` si no ha llegado nada. */
export function describeActivity(
  notices: Notice[],
  sightings: Sighting[],
  matches: Match[] = [],
): string | null {
  const similar = getOpenMatches(matches).length;
  const items = [
    notices.length > 0 && `${notices.length} aviso${notices.length === 1 ? '' : 's'}`,
    sightings.length > 0 && describeClues(sightings.length),
    similar > 0 && describeMatches(similar),
  ];
  const total = joinNames(items.filter((item) => item !== false));
  const unread =
    notices.filter(isNoticeUnread).length +
    sightings.filter(({ openedAt }) => !openedAt).length +
    matches.filter(isMatchUnread).length;
  return total ? `${total}${unread > 0 ? `, ${unread} sin ver` : ''}` : null;
}

/** Con menos metros, dos pistas pueden ser del mismo lugar marcado con poca precisión. */
const MIN_MOVE = 150;

/** Punto cardinal más cercano a la línea entre dos lugares, o `null` si están casi juntos. */
export function getHeading(from: Coords, to: Coords): Exclude<Direction, 'quieta'> | null {
  if (getDistance(from, to) < MIN_MOVE) return null;
  const north = to.latitude - from.latitude;
  // Cerca del ecuador, un grado de longitud mide casi lo mismo que uno de latitud.
  const east = to.longitude - from.longitude;
  if (Math.abs(north) > Math.abs(east)) return north > 0 ? 'norte' : 'sur';
  return east > 0 ? 'oriente' : 'occidente';
}

/** Título del recorrido, según lo último que se sabe. */
export function describeTrail(trail: TrailPoint[], sex: Post['sex']): string {
  const last = trail.at(-1);
  const previous = trail.at(-2);
  if (!last || !previous) return 'Todavía no hay pistas';
  if (last.kind === 'aviso') {
    return `${capitalize(getFinderName(last.notice))} dice que ${matchSex(sex, 'la')} tiene`;
  }
  const direction = last.kind === 'pista' ? last.sighting.direction : null;
  if (direction === 'quieta') return `Estaba ${matchSex(sex, 'quieta')} la última vez`;
  if (direction) return `Iba hacia el ${direction}`;
  const heading = getHeading(previous.location, last.location);
  return heading ? `Se movió hacia el ${heading}` : 'Sigue por la misma zona';
}

/** "hace 20 minutos", "ayer, 7:10 p. m.", "lunes 21 de diciembre, 4:30 p. m.". */
export function describeWhen(date: Date, now = new Date()): string {
  if (isSameDay(date, now)) return describeElapsed(date, now);
  const day = describeDay(date, now);
  return `${day.charAt(0).toLocaleLowerCase('es')}${day.slice(1)}, ${describeHour(date)}`;
}

/** "Al sur", "Quieto". */
export const getDirectionOptions = (sex: Post['sex']) =>
  [
    { value: 'no-se', label: 'No sé' },
    { value: 'quieta', label: matchSex(sex, 'Quieta') },
    { value: 'norte', label: 'Al norte' },
    { value: 'sur', label: 'Al sur' },
    { value: 'oriente', label: 'Al oriente' },
    { value: 'occidente', label: 'Al occidente' },
  ] as const;

/** Lo que se lee debajo del lugar. */
export function describePoint(point: TrailPoint, sex: Post['sex']): string {
  if (point.kind === 'perdida') return 'Aquí se perdió';
  if (point.kind === 'aviso') {
    return `${capitalize(getFinderName(point.notice))} dice que ${matchSex(sex, 'la')} tiene`;
  }
  const seen = `Alguien ${matchSex(sex, 'la')} vio`;
  const { direction } = point.sighting;
  if (!direction) return seen;
  return direction === 'quieta'
    ? `${seen}, estaba ${matchSex(sex, 'quieta')}`
    : `${seen}, iba hacia el ${direction}`;
}
