/**
 * PER-05: directorio de ayuda. `phone` en `null` es un teléfono que nadie ha comprobado: la app lo muestra
 * como pendiente y no deja llamar. Antes de publicar la app hay que llamar a cada uno.
 */
export type HelpContact = { id: string; name: string; detail: string; phone: string | null };

/** Lo indica la Alcaldía de Bucaramanga para casos de maltrato o abandono. */
export const EMERGENCY = '123';

/** Línea del Gaula de la Policía contra la extorsión: https://www.policia.gov.co/denunciar-extorsion */
export const EXTORTION = '165';

export const extortionSteps = [
  'Anota su teléfono y guarda los mensajes. La Policía te los puede pedir.',
  'No aceptes encontrarte en un lugar solitario. Ve siempre con alguien más.',
  `Si te amenaza o insiste, llama gratis al ${EXTORTION}, la línea de la Policía contra la extorsión.`,
];

export const helpContacts: HelpContact[] = [
  {
    id: 'veterinarias',
    name: 'Veterinarias 24 horas',
    detail: 'Para una urgencia de tu mascota o de una que encontraste',
    phone: null,
  },
  {
    id: 'bienestar',
    name: 'Bienestar Animal, Alcaldía',
    detail: 'Maltrato, abandono y animales de la calle',
    phone: null,
  },
  {
    id: 'refugios',
    name: 'Refugios y fundaciones',
    detail: 'Para preguntar si recibieron a tu mascota',
    phone: null,
  },
];

/** Un veterinario debe revisar estos pasos antes de publicar la app. */
export const injuredSteps = [
  'Acércate despacio y sin ruido. Con dolor, hasta un animal manso puede morder.',
  'Si está en la calle, cuida primero tu seguridad y pide que los carros paren.',
  'Muévelo lo menos posible. Si tienes que levantarlo, usa una manta o una tabla.',
  'No le des comida ni medicinas para personas.',
  'Llévalo a una veterinaria o pide ayuda al 123 si hay peligro o maltrato.',
  'Cuando esté a salvo, publícalo en la app para que su familia lo encuentre.',
];

export const questions = [
  {
    question: '¿Quién ve mi teléfono?',
    answer:
      'Nadie, hasta que tú lo compartes con una persona. Puedes retirarlo cuando quieras en Mis datos. Esa persona pudo haberlo anotado.',
  },
  {
    question: 'Me piden dinero para devolver a mi mascota. ¿Qué hago?',
    answer:
      'No envíes dinero. Toca “Me pidió dinero” en su aviso para reportarla y, si te amenaza, llama al 165, la línea de la Policía contra la extorsión.',
  },
  {
    question: '¿Cómo sé si de verdad tienen a mi mascota?',
    answer:
      'En su aviso, hazle una pregunta que solo sepa quien la tiene o pídele una foto de ahora. La foto debe mostrar a tu mascota junto a un número que le damos en ese momento. Ayuda a descubrir engaños, pero no es infalible.',
  },
  {
    question: '¿Por qué mi reporte salió del mapa?',
    answer:
      'Cada semana te preguntamos si sigues buscando. Si en 30 días no respondes ni editas el reporte, sale del mapa. No se borra: ábrelo en Mis publicaciones y toca “Volver al mapa”.',
  },
  {
    question: '¿Dónde nos encontramos para la entrega?',
    answer:
      'En un lugar público y de día. Ve con alguien más y lleva fotos o el carné de vacunas para probar que es tuya.',
  },
  {
    question: '¿Qué pasa cuando bloqueo a alguien?',
    answer:
      'Dejas de ver sus publicaciones, avisos, pistas y reclamos, y deja de ver tu teléfono. No le avisamos. Puedes desbloquearla en Ajustes.',
  },
  {
    question: '¿Cuánto tiempo guardan los avisos?',
    answer:
      'Hasta 30 días después de que cierras el caso. Luego se borran con sus teléfonos, lugares y fotos.',
  },
];

/** PRI-04: a dónde se escriben las consultas y los reclamos. Falta definirlo con el responsable. */
export const PRIVACY_EMAIL: string | null = null;

/** PRI-04: nombre de quien responde por los datos. Al definirlo, sube la versión del permiso `datos`. */
export const DATA_CONTROLLER: string | null = null;
