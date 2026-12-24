import { getFreshness } from '../../../functions/freshness.js';
import { describeAsk } from '../../../functions/messages.js';
import { miloPost } from '@/test/fake-data';

import { getAsk, isOffMap } from '../freshness';

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(2026, 5, 30, 12);
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);
const post = (days: number, changes = {}) => ({
  ...miloPost,
  createdAt: daysAgo(days),
  ...changes,
});

describe('BUS-07: reportes al día', () => {
  it.each([
    [0, null],
    [6.9, null],
    [7, 7],
    [13.9, 7],
    [14, 14],
    [29.9, 28],
  ])('a los %d días sigue en el mapa y la última pregunta es del día %s', (days, asked) => {
    const { askedAt, offMap } = getFreshness(post(days), now);
    expect(offMap).toBe(false);
    expect(askedAt).toEqual(asked === null ? null : daysAgo(days - asked));
  });

  it('a los 30 días sale del mapa, y desde entonces no se pregunta más', () => {
    expect(isOffMap(post(30), now)).toBe(true);
    expect(getFreshness(post(90), now).askedAt).toEqual(daysAgo(60));
  });

  it('responder o editar empieza la cuenta otra vez', () => {
    expect(getAsk(post(90, { confirmedAt: daysAgo(3) }), now)).toBeNull();
    expect(getAsk(post(90, { updatedAt: daysAgo(3) }), now)).toBeNull();
    expect(
      getAsk(post(90, { confirmedAt: daysAgo(8), updatedAt: daysAgo(40) }), now),
    ).toMatchObject({ offMap: false, askedAt: daysAgo(1) });
  });

  it('un caso cerrado o retirado no se pregunta', () => {
    expect(getAsk(post(90, { status: 'en-casa' }), now)).toBeNull();
    expect(getAsk(post(90, { status: 'retirada' }), now)).toBeNull();
    expect(isOffMap(post(90, { status: 'en-casa' }), now)).toBe(false);
  });

  it('pregunta según el caso', () => {
    expect(getAsk(post(7), now)).toMatchObject({
      title: '¿Sigues buscando a Milo?',
      detail: 'Si no respondes, sale del mapa el 23 de julio.',
      keep: 'Sí, sigo buscando',
      close: 'Ya lo encontré',
    });
    expect(getAsk(post(7, { status: 'encontrada', name: '', sex: null }), now)).toMatchObject({
      title: '¿Sigues cuidando a la mascota que encontraste?',
      keep: 'Sí, la tengo',
      close: 'Ya la entregué',
    });
    expect(getAsk(post(31, { name: '' }), now)).toMatchObject({
      title: 'Tu mascota ya no está en el mapa',
      keep: 'Volver al mapa',
    });
  });

  it('la notificación dice lo mismo y abre el reporte', () => {
    expect(describeAsk('uno', { name: 'Milo', status: 'perdida' }, false)).toMatchObject({
      title: '¿Sigues buscando a Milo?',
      path: '/publicacion/uno',
    });
    expect(describeAsk('uno', { name: 'Milo', status: 'perdida' }, true).title).toBe(
      'Milo ya no está en el mapa',
    );
  });
});
