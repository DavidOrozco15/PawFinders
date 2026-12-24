import {
  describeAnnouncement,
  describeClaimChange,
  describeNearby,
  describeNotice,
  describeNoticeChange,
} from '../../../functions/messages.js';
import { getCell, getCellsAround, getDistance, isNight } from '../../../functions/zone.js';

const notice = {
  postId: 'toby',
  petName: 'Toby',
  ownerId: 'julian',
  finderId: 'ana',
  finderName: 'Ana',
  place: 'Calle 48 # 23-45',
  note: 'La tengo en la portería',
  finderContact: null,
  ownerName: '',
  ownerContact: null,
  thankedAt: null,
};
const contact = { phone: '3005550178' };

describe('NOT-02: textos de las notificaciones', () => {
  it('le cuenta al dueño quién la tiene, sin la nota ni el lugar', () => {
    const message = describeNotice(notice);
    expect(message.title).toBe('Ana tiene a Toby');
    expect(message.path).toBe('/publicacion/toby/avisos');
    expect(JSON.stringify(message)).not.toMatch(/Calle|portería/);
  });

  it('de un evento dice el día en Colombia y el lugar; de lo demás, el comienzo', () => {
    // 8 p. m. del 9 de enero en Colombia ya es 10 de enero en el servidor.
    const startsAt = { toMillis: () => Date.parse('2027-01-10T01:00:00Z') };
    const event = { kind: 'evento', title: 'Caminata', text: 'Trae agua.', place: 'Parque' };
    expect(describeAnnouncement('uno', { ...event, startsAt })).toEqual({
      title: 'Caminata',
      message: '9 de enero, Parque',
      path: '/anuncio/uno',
      channel: 'anuncios',
    });
    const news = { ...event, kind: 'noticia', place: '', startsAt: null };
    expect(describeAnnouncement('uno', { ...news, text: 'Primera\nSegunda' }).message).toBe(
      'Primera',
    );
    const { message } = describeAnnouncement('uno', { ...news, text: 'a'.repeat(300) });
    expect(message).toHaveLength(120);
  });

  it('le cuenta a quien avisó que el dueño compartió su número, sin el número', () => {
    const after = { ...notice, ownerName: 'Julián', ownerContact: contact };
    const [change, ...others] = describeNoticeChange('toby_ana', notice, after);
    expect(others).toHaveLength(0);
    expect(change.to).toBe('ana');
    expect(change.message.title).toBe('Julián compartió su número');
    expect(change.message.path).toBe('/aviso/toby_ana');
    expect(JSON.stringify(change)).not.toContain(contact.phone);
  });

  it('abrir el aviso o dejar de compartir el número no avisa nada', () => {
    const shared = { ...notice, ownerName: 'Julián', ownerContact: contact };
    expect(describeNoticeChange('a', notice, { ...notice, openedAt: 1 })).toEqual([]);
    expect(describeNoticeChange('a', shared, notice)).toEqual([]);
  });

  it('una prueba y su respuesta avisan a la otra persona, sin decir qué se preguntó', () => {
    const question = { text: '¿Lleva collar rojo?', times: 1, answer: '', answeredAt: null };
    const asked = { ...notice, question };
    const answered = { ...notice, question: { ...question, answer: 'Azul', answeredAt: 1 } };
    const again = { ...notice, question: { ...question, times: 2 } };
    const [toFinder, ...others] = describeNoticeChange('toby_ana', notice, asked);
    const [toOwner, ...more] = describeNoticeChange('toby_ana', asked, answered);
    expect([...others, ...more]).toEqual([]);
    expect([toFinder.to, toFinder.message.path]).toEqual(['ana', '/aviso/toby_ana']);
    expect([toOwner.to, toOwner.message.path]).toEqual(['julian', '/publicacion/toby/avisos']);
    expect(JSON.stringify([toFinder, toOwner])).not.toMatch(/collar|Azul/);
    expect(describeNoticeChange('toby_ana', answered, again)).toHaveLength(1);
    expect(describeNoticeChange('toby_ana', answered, { ...answered, ownerSeenAt: 1 })).toEqual([]);
    const livePhoto = { code: '482', times: 1, photoPath: null, answeredAt: null };
    const [photo] = describeNoticeChange('toby_ana', answered, { ...answered, livePhoto });
    expect(photo.message.message).toBe('Te pide una foto de ahora.');
    expect(JSON.stringify(photo)).not.toContain('482');
  });

  it('aceptar un reclamo y compartir el número a la vez es una sola notificación', () => {
    const before = { answer: null, keeperContact: null };
    const accepted = { answer: 'aceptado', keeperContact: null };
    const shared = { answer: 'aceptado', keeperName: 'Julián', keeperContact: contact };
    expect(describeClaimChange('a', before, shared)?.title).toBe('Julián compartió su número');
    expect(describeClaimChange('a', before, accepted)?.title).toBe('Tu seña coincide');
    expect(describeClaimChange('a', accepted, { ...accepted, keeperSeenAt: 1 })).toBeNull();
  });

  it('la de cercanía dice la zona sin el número de la casa', () => {
    const post = {
      name: 'Misu',
      species: 'gato',
      sex: 'hembra',
      breed: 'Criolla',
      color: 'Gris',
      place: 'Calle 105 # 23-45, Provenza',
      location: { latitude: 7.09, longitude: -73.11 },
    };
    expect(describeNearby('misu', post, 912)).toEqual({
      title: 'Misu se perdió cerca de ti',
      message: 'Gata criolla, gris. A unos 900 m, por Calle 105, Provenza.',
      path: '/publicacion/misu',
      channel: 'cerca',
    });
  });
});

describe('zonas y horario', () => {
  it('es de noche de 10 p. m. a 6 a. m. en Colombia', () => {
    const at = (time: string) => isNight(new Date(`2026-12-24T${time}:00-05:00`));
    expect([at('21:59'), at('22:00'), at('00:30'), at('05:59'), at('06:00')]).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  it('las celdas vecinas cubren 10 km en cualquier dirección', () => {
    const zone = { latitude: 7.1001, longitude: -73.1001 };
    for (let angle = 0; angle < 360; angle += 15) {
      const radians = (angle * Math.PI) / 180;
      const post = {
        latitude: zone.latitude + 0.0895 * Math.sin(radians),
        longitude: zone.longitude + 0.0895 * Math.cos(radians),
      };
      expect(getDistance(zone, post)).toBeGreaterThan(9_800);
      expect(getCellsAround(post)).toContain(getCell(zone));
    }
  });
});
