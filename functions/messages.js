// NOT-02: lo que dice cada notificación. Se ve en la pantalla bloqueada, así que nunca lleva
// teléfonos, notas, señas ni el lugar exacto.
import { getAskTitle } from './freshness.js';
import { describePet, getArea, months } from './public-post.js';
import { describeDistance } from './zone.js';

/**
 * @typedef {'mascota' | 'pistas' | 'cerca' | 'reencuentros' | 'anuncios' | 'noche'} Channel
 * @typedef {{ title: string, message: string, path: string, channel: Channel }} Message
 */

/** @param {string} name */
const getPet = (name) => name || 'tu mascota';
/** @param {string} name */
const getOtherPet = (name) => name || 'la mascota';

/**
 * Alguien tiene a la mascota. Para el dueño.
 * @returns {Message}
 */
export const describeNotice = ({ postId, petName, finderName }) => ({
  title: `${finderName || 'Alguien'} tiene a ${getPet(petName)}`,
  message: 'Mira dónde está y cómo contactarle.',
  path: `/publicacion/${postId}/avisos`,
  channel: 'mascota',
});

/**
 * Cambios de un aviso que la otra persona debe saber.
 * @returns {{ to: string, message: Message }[]}
 */
export function describeNoticeChange(id, before, after) {
  const pet = getOtherPet(after.petName);
  const changes = [];
  if (!before.ownerContact && after.ownerContact) {
    changes.push({
      to: after.finderId,
      message: {
        title: `${after.ownerName || `El dueño de ${pet}`} compartió su número`,
        message: `Por tu aviso de ${pet}. Abre la app para llamar.`,
        path: `/aviso/${id}`,
        channel: 'mascota',
      },
    });
  }
  if (!before.finderContact && after.finderContact) {
    changes.push({
      to: after.ownerId,
      message: {
        title: `${after.finderName || 'Quien avisó'} compartió su número`,
        message: `Tiene a ${getPet(after.petName)}. Abre la app para llamar.`,
        path: `/publicacion/${after.postId}/avisos`,
        channel: 'mascota',
      },
    });
  }
  const asked = (field) => after[field] && after[field].times !== before[field]?.times;
  if (asked('question') || asked('livePhoto')) {
    changes.push({
      to: after.finderId,
      message: {
        title: `El dueño de ${pet} quiere confirmar que la tienes`,
        message: asked('question') ? 'Te hizo una pregunta.' : 'Te pide una foto de ahora.',
        path: `/aviso/${id}`,
        channel: 'mascota',
      },
    });
  }
  const answered = (field) => after[field]?.answeredAt && !before[field]?.answeredAt;
  if (answered('question') || answered('livePhoto')) {
    changes.push({
      to: after.ownerId,
      message: {
        title: answered('question')
          ? `${after.finderName || 'Quien avisó'} respondió tu pregunta`
          : `${after.finderName || 'Quien avisó'} envió la foto que pediste`,
        message: `Mira si de verdad tiene a ${getPet(after.petName)}.`,
        path: `/publicacion/${after.postId}/avisos`,
        channel: 'mascota',
      },
    });
  }
  if (!before.thankedAt && after.thankedAt) {
    changes.push({
      to: after.finderId,
      message: {
        title: `La familia de ${pet} te da las gracias`,
        message: 'Ya está en casa, y tu aviso ayudó.',
        path: `/aviso/${id}`,
        channel: 'mascota',
      },
    });
  }
  return changes;
}

/** @returns {Message} */
export const describeSighting = ({ postId, petName }) => ({
  title: `Nueva pista de ${getPet(petName)}`,
  message: 'Mira en el mapa dónde y a qué hora.',
  path: `/publicacion/${postId}/recorrido`,
  channel: 'pistas',
});

/** @returns {Message} */
export const describeClaim = ({ postId, claimantName }) => ({
  title: `${claimantName || 'Alguien'} dice que es su mascota`,
  message: 'Compara su seña con la que guardaste.',
  path: `/publicacion/${postId}/reclamos`,
  channel: 'mascota',
});

/**
 * Respuesta para quien reclamó, o `null` si el cambio no le importa.
 * @returns {Message | null}
 */
export function describeClaimChange(id, before, after) {
  const base = { path: `/reclamo/${id}`, channel: /** @type {const} */ ('mascota') };
  if (!before.keeperContact && after.keeperContact) {
    return {
      ...base,
      title: `${after.keeperName || 'Quien la cuida'} compartió su número`,
      message: 'Tu seña coincide. Abre la app para llamar.',
    };
  }
  if (!after.answer || before.answer === after.answer) return null;
  return after.answer === 'aceptado'
    ? { ...base, title: 'Tu seña coincide', message: 'Quien la cuida aceptó tu reclamo.' }
    : { ...base, title: 'Tu seña no coincidió', message: 'Quien la cuida no aceptó tu reclamo.' };
}

/**
 * PUB-08: apareció una mascota parecida a la perdida. Es una sugerencia, así que no afirma que sea ella.
 * @param {{ lostId: string, petName: string, distance: number, species: import('./public-post.js').Species, sex: import('./public-post.js').Sex, breed: string, color: string }[]} matches
 * Todas de la misma mascota perdida.
 * @returns {Message}
 */
export function describeMatches(matches) {
  const [match] = matches;
  const pet = getPet(match.petName);
  const base = {
    path: `/publicacion/${match.lostId}/coincidencias`,
    channel: /** @type {const} */ ('mascota'),
  };
  if (matches.length > 1) {
    return {
      ...base,
      title: `${matches.length} encontradas se parecen a ${pet}`,
      message: 'Mira las fotos y dinos si es alguna.',
    };
  }
  return {
    ...base,
    title: `¿Será ${pet}?`,
    message: `Encontraron: ${describePet(match).toLocaleLowerCase('es')}, a ${describeDistance(match.distance)} de donde se perdió. Mira la foto.`,
  };
}

/**
 * BUS-07: pregunta semanal al dueño de un reporte, o que ya salió del mapa.
 * @param {string} id
 * @param {{ name: string, status: string }} post
 * @param {boolean} offMap
 * @returns {Message}
 */
export const describeAsk = (id, post, offMap) => ({
  title: getAskTitle(post, offMap),
  message: offMap
    ? 'Tu reporte sigue guardado. Vuelve a mostrarlo con un toque.'
    : 'Respóndenos con un toque para que siga en el mapa.',
  path: `/publicacion/${id}`,
  channel: 'mascota',
});

/**
 * NOT-01: se perdió una mascota en la zona de la persona.
 * @param {number} distance En metros.
 * @returns {Message}
 */
export function describeNearby(id, post, distance) {
  const area = getArea(post);
  const where = `A unos ${describeDistance(distance).replace('menos de ', '')}${area ? `, por ${area}` : ''}`;
  return {
    title: `${post.name || 'Una mascota'} se perdió cerca de ti`,
    message: `${describePet(post)}. ${where}.`,
    path: `/publicacion/${id}`,
    channel: 'cerca',
  };
}

/** Largo máximo del texto de un anuncio en la notificación. Completo se lee en la app. */
const MAX_PREVIEW = 120;
/** Hora de Colombia, sin importar dónde corra el servidor. */
const COLOMBIA = -5 * 60 * 60 * 1000;

/**
 * Anuncio del dueño de la app para todos. De un evento dice el día y el lugar.
 * @returns {Message}
 */
export function describeAnnouncement(id, { kind, title, text, place, startsAt }) {
  const day = startsAt && new Date(startsAt.toMillis() + COLOMBIA);
  const [first] = text.split('\n');
  const message =
    kind === 'evento' && day
      ? `${day.getUTCDate()} de ${months[day.getUTCMonth()]}${place ? `, ${place}` : ''}`
      : first.length > MAX_PREVIEW
        ? `${first.slice(0, MAX_PREVIEW - 1).trimEnd()}…`
        : first;
  return { title, message, path: `/anuncio/${id}`, channel: 'anuncios' };
}

/**
 * La respuesta no va en el texto: puede ser privada.
 * @returns {Message}
 */
export const describeReply = () => ({
  title: 'Respondimos tu mensaje',
  message: 'Léelo en Escríbenos.',
  path: '/escribenos',
  channel: 'mascota',
});

/** @returns {Message} */
export const describeReunion = (id, { petName }) => ({
  title: `${petName || 'La mascota que se perdió cerca'} ya está en casa`,
  message: 'Gracias por estar pendiente.',
  path: `/publicacion/${id}`,
  channel: 'reencuentros',
});
