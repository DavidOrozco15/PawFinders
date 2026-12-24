import type { Coords } from './location';
import { describePet } from './pet-text';
import type { Species } from './pets';
import type { Post } from './posts';

/** MAP-04. `null` es "todas". La distancia solo cuenta si se sabe dónde está la persona. */
export type Filters = {
  species: Species | null;
  status: 'perdida' | 'encontrada' | null;
  km: number;
};

export const defaultFilters: Filters = { species: null, status: null, km: 5 };
export const MIN_KM = 1;
export const MAX_KM = 10;

/** Reporte con su distancia en metros, o `null` si no se sabe dónde está la persona. */
export type NearbyPost = Post & { distance: number | null };

const EARTH_RADIUS = 6_371_000;
const METERS_PER_DEGREE = 111_320;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Metros en línea recta. */
export function getDistance(a: Coords, b: Coords): number {
  const latitude = toRadians(b.latitude - a.latitude);
  const longitude = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) *
      Math.cos(toRadians(b.latitude)) *
      Math.sin(longitude / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h));
}

/** "menos de 100 m", "400 m", "2,1 km". */
export function describeDistance(meters: number): string {
  if (meters < 100) return 'menos de 100 m';
  if (meters < 950) return `${Math.round(meters / 100) * 100} m`;
  const km = meters / 1000;
  return `${String(km < 9.95 ? Math.round(km * 10) / 10 : Math.round(km)).replace('.', ',')} km`;
}

export const withDistance = (posts: Post[], from: Coords | null): NearbyPost[] =>
  posts.map((post) => ({ ...post, distance: from && getDistance(from, post.location) }));

const isWithin = ({ distance }: NearbyPost, km: number) =>
  distance === null || distance <= km * 1000;

const matchesKind = (post: NearbyPost, { species, status }: Filters) =>
  (species === null || post.species === species) && (status === null || post.status === status);

export const filterPosts = (posts: NearbyPost[], filters: Filters) =>
  posts.filter((post) => matchesKind(post, filters) && isWithin(post, filters.km));

const byDistance = (a: NearbyPost, b: NearbyPost) => (a.distance ?? 0) - (b.distance ?? 0);
const byDate = (a: NearbyPost, b: NearbyPost) => b.createdAt.getTime() - a.createdAt.getTime();

export type Order = 'cerca' | 'recientes';

/** MAP-08. Sin ubicación no hay distancias y queda el orden por fecha. */
export const sortPosts = (posts: NearbyPost[], order: Order) =>
  [...posts].sort((a, b) => (order === 'cerca' && byDistance(a, b)) || byDate(a, b));

/** El más cercano de la especie y el estado pedidos, aunque esté fuera de la distancia. */
export const findNearest = (posts: NearbyPost[], filters: Filters): NearbyPost | undefined =>
  posts.filter((post) => matchesKind(post, filters)).sort(byDistance)[0];

/** Sin mayúsculas ni tildes. */
const simplify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es');

/** Busca cada palabra en el nombre, la raza, el color, la especie y el barrio. */
export function searchPosts(posts: NearbyPost[], text: string) {
  const words = simplify(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return posts;
  return posts.filter((post) => {
    const content = simplify([post.name, describePet(post), post.place].join(' '));
    return words.every((word) => content.includes(word));
  });
}

/** PUB-08: hasta dónde y desde cuándo se buscan parecidas. */
export const SIMILAR_KM = 5;
export const SIMILAR_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

/** Raíz de cada color, para que "Negra con blanco" coincida con "negro". */
const getColorWords = (color: string) =>
  simplify(color)
    .split(/[^a-zñ]+/)
    .filter((word) => word.length > 3)
    .map((word) => word.replace(/[ao]s?$/, ''));

export const isSimilarColor = (a: string, b: string) => {
  const words = getColorWords(b);
  return getColorWords(a).some((word) => words.includes(word));
};

/**
 * PUB-08: mascotas perdidas que pueden ser la que alguien encontró, sin contar las de esa persona.
 * El color es un texto libre, así que solo cambia el orden: descartar por él escondería a la correcta.
 */
export function findSimilar(
  posts: Post[],
  found: { species: Species; color: string; location: Coords; date: Date },
  uid: string,
): NearbyPost[] {
  const date = found.date.getTime();
  const matchesColor = (post: Post) => isSimilarColor(post.color, found.color);
  return withDistance(posts, found.location)
    .filter(
      (post) =>
        post.status === 'perdida' &&
        post.ownerId !== uid &&
        post.species === found.species &&
        isWithin(post, SIMILAR_KM) &&
        // La hora de la pérdida es aproximada: vale hasta un día después.
        post.lostAt.getTime() >= date - SIMILAR_DAYS * DAY &&
        post.lostAt.getTime() <= date + DAY,
    )
    .sort((a, b) => Number(matchesColor(b)) - Number(matchesColor(a)) || byDistance(a, b));
}

export const isFiltered = ({ species, status, km }: Filters) =>
  species !== defaultFilters.species ||
  status !== defaultFilters.status ||
  km !== defaultFilters.km;

const plural = (amount: number, word: string) => `${amount} ${word}${amount === 1 ? '' : 's'}`;

/** "6 perdidas, 1 encontrada". */
export function describeCount(posts: Pick<Post, 'status'>[]): string {
  const found = posts.filter(({ status }) => status === 'encontrada').length;
  const lost = posts.length - found;
  return (
    [lost && plural(lost, 'perdida'), found && plural(found, 'encontrada')]
      .filter(Boolean)
      .join(', ') || 'Ninguna mascota'
  );
}

const speciesPlurals = {
  perro: { name: 'perros', ending: 'os' },
  gato: { name: 'gatos', ending: 'os' },
  otra: { name: 'otras especies', ending: 'as' },
  todas: { name: 'mascotas', ending: 'as' },
} as const;

/** "perros perdidos", "mascotas reportadas". */
export function describeKind({ species, status }: Filters): string {
  const { name, ending } = speciesPlurals[species ?? 'todas'];
  const word = status === 'perdida' ? 'perdid' : status === 'encontrada' ? 'encontrad' : 'reportad';
  return `${name} ${word}${ending}`;
}

/** Parte del mapa que se ve: su centro y cuántos grados abarca. */
export type Region = Coords & { latitudeDelta: number; longitudeDelta: number };

/** Región que deja ver todo lo que está a esa distancia. */
export function getRegion(center: Coords, km: number): Region {
  const delta = (km * 2 * 1000 * 1.1) / METERS_PER_DEGREE;
  return { ...center, latitudeDelta: delta, longitudeDelta: delta };
}

/** Menos que esto, unos 200 metros, es acercar el mapa sin ganar nada. */
const MIN_DELTA = 0.002;

/** Región que deja ver todos los puntos. */
export function getRegionAround(points: Coords[]): Region {
  const latitudes = points.map(({ latitude }) => latitude);
  const longitudes = points.map(({ longitude }) => longitude);
  const [south, north] = [Math.min(...latitudes), Math.max(...latitudes)];
  const [west, east] = [Math.min(...longitudes), Math.max(...longitudes)];
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: Math.max((north - south) * 1.8, MIN_DELTA),
    longitudeDelta: Math.max((east - west) * 1.8, MIN_DELTA),
  };
}

/** Los puntos están tan juntos que acercar el mapa no los separa. */
export const areTogether = (points: Coords[]) =>
  points.every((point) => getDistance(points[0], point) < 15);

/** Píxeles por grado, por pasos: un cambio mínimo de acercamiento no rearma los grupos. */
function getScale(longitudeDelta: number, width: number) {
  const zoom = Math.log2(width / longitudeDelta);
  return 2 ** (Math.round(zoom * 2) / 2);
}

export type Cluster = { id: string; center: Coords; posts: NearbyPost[] };

/** Los marcadores a menos de estos píxeles se taparían. */
const CLUSTER_SIZE = 44;

/**
 * MAP-09: junta los marcadores que se taparían. Depende del acercamiento y no del centro, así
 * que mover el mapa no cambia los grupos.
 */
export function clusterPosts(
  posts: NearbyPost[],
  longitudeDelta: number,
  width: number,
): Cluster[] {
  const scale = getScale(longitudeDelta, width);
  const pending = [...posts].sort((a, b) => (a.id < b.id ? -1 : 1));
  const clusters: Cluster[] = [];
  while (pending.length > 0) {
    const [first] = pending;
    const isClose = ({ location }: NearbyPost) => {
      const x = (location.longitude - first.location.longitude) * scale;
      // En el mapa, un grado de latitud mide más que uno de longitud al alejarse del ecuador.
      const y =
        ((location.latitude - first.location.latitude) * scale) /
        Math.cos(toRadians(first.location.latitude));
      return Math.hypot(x, y) < CLUSTER_SIZE;
    };
    const members = pending.filter(isClose);
    for (const member of members) pending.splice(pending.indexOf(member), 1);
    const average = (key: keyof Coords) =>
      members.reduce((sum, { location }) => sum + location[key], 0) / members.length;
    clusters.push({
      id: members.map(({ id }) => id).join('+'),
      center: { latitude: average('latitude'), longitude: average('longitude') },
      posts: members,
    });
  }
  return clusters;
}
