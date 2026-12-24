// Lo único que una publicación muestra fuera de la app: página web, cartel y mensajes. Lo usan la
// app y la función del servidor, para que las tres partes digan lo mismo.

/**
 * @typedef {'macho' | 'hembra' | null} Sex
 * @typedef {'perro' | 'gato' | 'otra'} Species
 * @typedef {{ species: Species, sex: Sex, breed: string, color: string }} PetKind
 * @typedef {{ latitude: number, longitude: number }} Coords
 * @typedef {PetKind & {
 *   name: string,
 *   status: 'perdida' | 'encontrada' | 'en-casa' | 'retirada',
 *   place: string,
 *   location: Coords,
 *   lostAt: Date,
 *   returnedBy?: string | null,
 * }} SharedPost
 */

const speciesNames = {
  perro: { macho: 'Perro', hembra: 'Perra' },
  gato: { macho: 'Gato', hembra: 'Gata' },
};

export const months = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/**
 * Termina una palabra según el sexo: "lo" o "la", "solo" o "sola".
 * @param {Sex} sex
 * @param {string} word
 */
export const matchSex = (sex, word) => (sex === 'macho' ? word.replace(/a$/, 'o') : word);

/**
 * "Perra", "Gato" u "Otra".
 * @param {Pick<PetKind, 'species' | 'sex'>} pet
 */
export const getSpeciesName = ({ species, sex }) =>
  species === 'otra' ? 'Otra' : speciesNames[species][sex ?? 'macho'];

/**
 * "Gata criolla, naranja".
 * @param {PetKind} pet
 */
export function describePet({ species, sex, breed, color }) {
  const kind =
    species === 'otra'
      ? breed || 'Otra especie'
      : [getSpeciesName({ species, sex }), breed.toLocaleLowerCase('es')].filter(Boolean).join(' ');
  return [kind, color.toLocaleLowerCase('es')].filter(Boolean).join(', ');
}

const HOUR = 60 * 60 * 1000;
/** @param {Date} date */
const inColombia = (date) => new Date(date.getTime() - 5 * HOUR);

/**
 * "23 de diciembre", en hora de Colombia y con el año si es otro.
 * @param {Date} date
 */
function describeDate(date, now = new Date()) {
  const day = inColombia(date);
  const text = `${day.getUTCDate()} de ${months[day.getUTCMonth()]}`;
  const year = day.getUTCFullYear();
  return year === inColombia(now).getUTCFullYear() ? text : `${text} de ${year}`;
}

const cities = [
  { name: 'Bucaramanga', latitude: 7.1193, longitude: -73.1227 },
  { name: 'Floridablanca', latitude: 7.0622, longitude: -73.0864 },
  { name: 'Girón', latitude: 7.0682, longitude: -73.1698 },
  { name: 'Piedecuesta', latitude: 6.9873, longitude: -73.0495 },
];
/** Unos 11 km. */
const CITY_REACH = 0.1;

/**
 * El municipio más cercano, o vacío si el punto queda lejos de todos.
 * @param {Coords} point
 */
export function getCity({ latitude, longitude }) {
  const [nearest] = cities
    .map((city) => ({
      name: city.name,
      distance: Math.hypot(city.latitude - latitude, city.longitude - longitude),
    }))
    .sort((a, b) => a.distance - b.distance);
  return nearest.distance < CITY_REACH ? nearest.name : '';
}

/** Lo que convierte una calle en la dirección exacta de una casa. */
const exactParts = [
  // "# 23-45", "No. 23 - 45", "número 23"
  /(?:#|\b(?:no|nro|núm|num)\.?(?=\s*\d)|\bn[°º]|\bnúmero\b)\s*\d+\s*[a-z]?\b(?:\s*bis\b)?(?:\s*[-–]\s*\d+)?/giu,
  // "23-45", "23A-45"
  /\b\d+\s?[a-z]?\s*[-–]\s*\d+\b/giu,
  // "Apto 302", "Torre 2", "casa 14B"
  /\b(?:apto|apartamento|apt|casa|torre|bloque|interior|int|piso|manzana|mz|lote|local|oficina)\b\.?\s*(?:#|no\.?)?\s*\d+\s?[a-z]?\b/giu,
];

/**
 * Zona de una publicación. El lugar lo escribe la persona y puede ser la dirección de su casa, así
 * que se le quitan los números que la señalan: "Calle 105 # 23-45, Provenza" es "Calle 105, Provenza".
 * @param {Pick<SharedPost, 'place' | 'location'>} post
 */
export function getArea({ place, location }) {
  const area = exactParts
    .reduce((text, part) => text.replace(part, ' '), place)
    .split(',')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => /[\p{L}\d]/u.test(part))
    .join(', ');
  return area || getCity(location);
}

/**
 * Textos públicos de una publicación. Nunca incluye el punto del mapa, la descripción, la seña
 * secreta ni quién la publicó.
 * @param {SharedPost} post
 */
export function describePublicPost(post, now = new Date()) {
  const { name, sex, status } = post;
  const la = matchSex(sex, 'la');
  const found = status === 'encontrada';
  const day = describeDate(post.lostAt, now);
  return {
    found,
    headline: found ? `¿${matchSex(sex, 'La')} conoces?` : 'Se busca',
    title: name || (found ? `¿Es ${matchSex(sex, 'tuya')}?` : `Ayuda a encontrar${la}`),
    /** Para usarlo dentro de una frase. */
    subject: name || 'esta mascota',
    /** "la" o "lo". */
    pronoun: la,
    pet: describePet(post),
    when: found ? `Apareció el ${day}` : `Se perdió el ${day}`,
    area: getArea(post),
    ask: found ? `Escanea el código si sabes de quién es.` : `Escanea el código si ${la} viste.`,
    photoLabel: name ? `Foto de ${name}` : 'Foto de la mascota',
  };
}
