import { fireworksTip, walkEvent } from '@/test/fake-announcements';

import { describeAnnouncement, describeStart, groupAnnouncements } from '../announcement-text';

const now = new Date(2026, 11, 24, 10);

describe('textos de los anuncios', () => {
  it('dice cuándo empieza un evento', () => {
    const plain = (date: Date) => describeStart(date, now).replaceAll('\u00a0', ' ');
    expect(plain(new Date(2026, 11, 24, 16))).toBe('Hoy, 4:00 p. m.');
    expect(plain(new Date(2026, 11, 25, 9, 30))).toBe('Mañana, 9:30 a. m.');
    expect(plain(new Date(2027, 0, 9, 9, 30))).toBe('Sábado 9 de enero de 2027, 9:30 a. m.');
  });

  it('resume un evento con su lugar y un consejo con su primera línea', () => {
    const event = { ...walkEvent, startsAt: new Date(2026, 11, 24, 16) };
    expect(describeAnnouncement(event, now)).toMatch(/^Hoy, .+, Parque San Pío$/);
    expect(describeAnnouncement(fireworksTip, now)).toBe('Pasea temprano.');
  });

  it('ordena los eventos por fecha, sin importar cuándo se publicaron', () => {
    const later = { ...walkEvent, id: 'feria', startsAt: new Date(Date.now() + 9 * 86_400_000) };
    const { events, news } = groupAnnouncements([later, fireworksTip, walkEvent]);
    expect(events.map(({ id }) => id)).toEqual(['caminata', 'feria']);
    expect(news).toEqual([fireworksTip]);
  });
});
