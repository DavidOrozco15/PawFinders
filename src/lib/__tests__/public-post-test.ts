import { describePublicPost, getArea } from '../../../functions/public-post.js';

import { miloPost } from '@/test/fake-data';

import { getShareText } from '../share';
import { renderPoster } from '../poster-html';
import { getQrPath } from '../qr';

jest.mock('../post-url', () => ({ getPostUrl: (id: string) => `https://pf.web.app/p/${id}` }));

const location = { latitude: 7.12, longitude: -73.11 };
const area = (place: string) => getArea({ place, location });

describe('getArea', () => {
  it.each([
    ['Provenza', 'Provenza'],
    ['Parque San Pío, Bucaramanga', 'Parque San Pío, Bucaramanga'],
    ['Calle 105 # 23-45, Provenza', 'Calle 105, Provenza'],
    ['Calle 105 #23 - 45 Provenza', 'Calle 105 Provenza'],
    ['Cra 27 No. 36-12', 'Cra 27'],
    ['Cra 27 N° 36A-12', 'Cra 27'],
    ['Carrera 27 36-12, Sotomayor', 'Carrera 27, Sotomayor'],
    ['Calle 45 número 12', 'Calle 45'],
    ['Conjunto El Lago, torre 3 apto 502', 'Conjunto El Lago'],
    ['Lagos 2, casa 14', 'Lagos 2'],
    ['No. 23-45', 'Bucaramanga'],
    ['', 'Bucaramanga'],
  ])('"%s" es "%s"', (place, expected) => expect(area(place)).toBe(expected));

  it('sin lugar, dice el municipio más cercano', () => {
    expect(getArea({ place: '', location: { latitude: 6.99, longitude: -73.05 } })).toBe(
      'Piedecuesta',
    );
    expect(getArea({ place: '', location: { latitude: 4.7, longitude: -74.1 } })).toBe('');
  });
});

describe('describePublicPost', () => {
  const now = new Date('2026-12-24T03:00:00Z');

  it('usa el día de Colombia y el sexo de la mascota', () => {
    const text = describePublicPost({ ...miloPost, lostAt: new Date('2026-12-24T02:00:00Z') }, now);
    expect(text).toMatchObject({
      headline: 'Se busca',
      title: 'Milo',
      pet: 'Gato criollo, naranja',
      when: 'Se perdió el 23 de diciembre',
      area: 'Provenza',
      ask: 'Escanea el código si lo viste.',
    });
  });

  it('una encontrada no tiene nombre', () => {
    const post = { ...miloPost, name: '', sex: 'hembra' as const, status: 'encontrada' as const };
    expect(describePublicPost(post, now)).toMatchObject({
      headline: '¿La conoces?',
      title: '¿Es tuya?',
      found: true,
    });
  });
});

const secrets = [String(miloPost.location.latitude), miloPost.description, miloPost.ownerId];

it('PRI-01: el mensaje lleva el enlace y nada privado', () => {
  const text = getShareText({ ...miloPost, ownerId: 'cuenta-ana' });
  expect(text).toContain('Se busca a Milo.');
  expect(text).toContain('Si lo viste, avisa aquí: https://pf.web.app/p/reporte-milo');
  expect(text).not.toContain('cuenta-ana');
  secrets.slice(0, 2).forEach((secret) => expect(text).not.toContain(secret));
});

it('la hoja para imprimir no deja entrar código ni datos privados', () => {
  const html = renderPoster(describePublicPost({ ...miloPost, name: '<script>x</script>' }), {
    photo: 'data:image/jpeg;base64,AAAA',
    qr: getQrPath('https://pf.web.app/p/reporte-milo'),
    fonts: { title: null, text: null },
  });
  expect(html).not.toContain('<script>');
  expect(html).toContain('&lt;script&gt;');
  secrets.slice(0, 2).forEach((secret) => expect(html).not.toContain(secret));
});
