import { matchSex } from './pet-text';
import type { Post } from './posts';

/** Si un gato vive adentro o sale a la calle: cambia hasta dónde conviene buscarlo. */
export type CatLife = 'adentro' | 'sale';

export const catLifeOptions = [
  { value: 'adentro', label: 'Vive adentro' },
  { value: 'sale', label: 'Sale a la calle' },
] as const;

export type StepId =
  | 'casa'
  | 'publicar'
  | 'calles'
  | 'escondites'
  | 'noche'
  | 'no-perseguir'
  | 'comida'
  | 'jaula'
  | 'jaula-trampa'
  | 'amanecer'
  | 'cuadra'
  | 'olor'
  | 'cartel'
  | 'refugios';

export type Step = { id: StepId; title: string; text: string };

export type Guide = {
  /** "Guía para gatos asustadizos". */
  title: string;
  /** Qué hacer si la tiene al frente. */
  ifSeen: string;
  steps: Step[];
};

type GuidePost = Pick<Post, 'name' | 'species' | 'sex' | 'behavior'>;

/** Una que no se debe perseguir se busca igual que una asustadiza. */
export const isShy = ({ behavior }: Pick<Post, 'behavior'>) =>
  behavior === 'asustadiza' || behavior === 'no-perseguir';

/**
 * BUS-06. Falta que un veterinario revise estos consejos antes de lanzar la app.
 *
 * De dónde salen:
 * - Distancias de los gatos (mitad a 50 m o menos; 39 m los de adentro, 300 m los que salen) y los
 *   que nunca salieron de casa: https://pmc.ncbi.nlm.nih.gov/articles/PMC5789300
 * - Gatos que se esconden en silencio: https://bestfriends.org/node/546796
 * - Perros asustados, comida a la misma hora y olor conocido: https://bestfriends.org/node/616062,
 *   https://www.humaneworld.org/resources/how-find-lost-dog y
 *   https://petfbi.org/what-to-do/lost-dog-behavior/
 * - Aves: https://petfbi.org/i-lost-a-bird/
 */
export function getGuide(post: GuidePost, catLife: CatLife | null = null): Guide {
  if (post.species === 'perro') return isShy(post) ? getShyDogGuide(post) : getDogGuide(post);
  if (post.species === 'gato') return getCatGuide(post, catLife);
  return getOtherGuide(post);
}

const publish: Step = {
  id: 'publicar',
  title: 'Publica el reporte en PawFinders',
  text: 'Listo: ya aparece en el mapa de todos',
};

const shelters: Step = {
  id: 'refugios',
  title: 'Visita refugios y veterinarias',
  text: 'Ve en persona, con una foto, y vuelve cada pocos días',
};

const scent: Step = {
  id: 'olor',
  title: 'Deja su cama o tu ropa en la puerta',
  text: 'El olor conocido le puede ayudar a volver',
};

const getName = ({ name }: GuidePost) => name || 'tu mascota';

function getDogGuide(post: GuidePost): Guide {
  const la = matchSex(post.sex, 'la');
  return {
    title: 'Guía para perros',
    ifSeen: `Llama a ${getName(post)} con voz alegre. Si duda o se aleja, no corras detrás: agáchate y ofrécele comida.`,
    steps: [
      {
        id: 'calles',
        title: 'Recorre ya las calles cercanas',
        text: `A pie, con su correa y su comida favorita. Lláma${la} con calma`,
      },
      publish,
      {
        id: 'cuadra',
        title: 'Avisa en tu cuadra y en portería',
        text:
          post.behavior === 'mansa'
            ? 'Muestra la foto. Como es de buen trato, pudo irse con quien le habló'
            : `Muestra la foto. Alguien pudo recoger${la} para cuidar${la}`,
      },
      scent,
      {
        id: 'cartel',
        title: 'Pega carteles grandes en las esquinas',
        text: 'Que se puedan leer desde un carro. Pide permiso antes de pegarlos',
      },
      shelters,
    ],
  };
}

function getShyDogGuide(post: GuidePost): Guide {
  const la = matchSex(post.sex, 'la');
  return {
    title: 'Guía para perros asustadizos',
    ifSeen: `No corras ni llames a ${getName(post)}. Agáchate de lado, sin mirar${la} de frente, y tira cerca comida que huela rico. Espera a que se acerque.`,
    steps: [
      {
        id: 'no-perseguir',
        title: `Pide a todos que no ${la} persigan`,
        text: 'Con miedo puede correr hacia los carros. Que te avisen dónde está, sin acercarse',
      },
      publish,
      {
        id: 'comida',
        title: `Deja comida y agua donde ${la} vieron`,
        text: 'Siempre en el mismo lugar y a la misma hora. Mira desde lejos si vuelve',
      },
      scent,
      {
        id: 'cartel',
        title: 'Pega carteles también en otros barrios',
        text: 'Un perro con miedo puede alejarse varios kilómetros',
      },
      {
        id: 'cuadra',
        title: 'Avisa en tu cuadra y en portería',
        text: 'Muestra la foto y pide mirar las cámaras',
      },
      {
        ...shelters,
        text: 'Ve en persona, con una foto. Pregunta si prestan una jaula trampa',
      },
    ],
  };
}

const catDistance: Record<CatLife | 'sin-saber', string> = {
  adentro:
    'Mira bajo carros, matas y escaleras. La mitad de los que viven adentro aparece a menos de 40 metros',
  sale: 'Mira bajo carros, matas y escaleras, y en sus rutas de siempre. La mitad de los que salen aparece a menos de 300 metros',
  'sin-saber':
    'Mira bajo carros, matas y escaleras. La mitad de los gatos aparece a 50 metros o menos',
};

function getCatGuide(post: GuidePost, life: CatLife | null): Guide {
  const la = matchSex(post.sex, 'la');
  const shy = isShy(post);
  const trap: Step = {
    id: 'jaula-trampa',
    title: 'Consigue una jaula trampa',
    text: 'Pregunta en veterinarias y refugios. Ponle comida y revísala seguido',
  };
  return {
    title: shy ? 'Guía para gatos asustadizos' : 'Guía para gatos',
    ifSeen: shy
      ? `No corras ni intentes agarrar a ${getName(post)}. Siéntate lejos, habla bajito y deja comida. Puede tardar en acercarse, aunque te conozca.`
      : `No corras hacia ${getName(post)}. Siéntate, habla bajito y ofrécele comida.`,
    steps: [
      {
        id: 'casa',
        title: 'Revisa primero toda la casa',
        text: 'Clósets, cajones, camas y detrás de la nevera. Algunos nunca salieron',
      },
      publish,
      {
        id: 'escondites',
        title: 'Busca en escondites muy cerca',
        text: catDistance[life ?? 'sin-saber'],
      },
      {
        id: 'cuadra',
        title: 'Pide revisar garajes y patios',
        text: 'Entra a mirar con permiso: un gato con miedo se esconde y no maúlla',
      },
      {
        id: 'noche',
        title: 'Vuelve de noche, con linterna',
        text: `Con la calle en silencio es más fácil que salga. Lláma${la} bajito y espera`,
      },
      ...(shy ? [trap] : []),
      {
        id: 'cartel',
        title: 'Pega carteles en las cuadras cercanas',
        text: 'Tiendas, porterías y veterinarias',
      },
      shelters,
    ],
  };
}

function getOtherGuide(post: GuidePost): Guide {
  const la = matchSex(post.sex, 'la');
  return {
    title: isShy(post) ? 'Guía para mascotas asustadizas' : 'Guía para otras mascotas',
    ifSeen: isShy(post)
      ? `No persigas a ${getName(post)}. Deja comida cerca, aléjate y espera en silencio a que se acerque.`
      : `Acércate a ${getName(post)} despacio y sin ruido, con comida. Ten lista su jaula.`,
    steps: [
      {
        id: 'casa',
        title: 'Busca en casa y muy cerca',
        text: 'Rincones, matas y muebles. Si vuela, mira también árboles y techos',
      },
      publish,
      {
        id: 'jaula',
        title: 'Deja su jaula abierta, con comida y agua',
        text: 'En un lugar seguro donde la pueda ver',
      },
      {
        id: 'amanecer',
        title: `Búsca${la} al amanecer y al atardecer`,
        text: 'Hay menos ruido, y a esas horas las aves cantan más',
      },
      {
        id: 'cuadra',
        title: 'Avisa en tu cuadra y en portería',
        text: 'Muestra la foto y pide revisar patios y balcones',
      },
      {
        id: 'cartel',
        title: 'Pega un cartel cerca',
        text: 'Tiendas, veterinarias y parques',
      },
      shelters,
    ],
  };
}
