import { describeNotices, isAnswerUnread, joinNames } from '@/lib/notice-text';
import { luisNotice, makeContact } from '@/test/fake-notices';

it('une los nombres', () => {
  expect(joinNames(['Laura'])).toBe('Laura');
  expect(joinNames(['Laura', 'Andrés'])).toBe('Laura y Andrés');
  expect(joinNames(['Laura', 'Andrés', 'Inés'])).toBe('Laura, Andrés e Inés');
});

it('cuenta los avisos nuevos', () => {
  const opened = { ...luisNotice, openedAt: new Date() };
  expect(describeNotices([opened])).toBe('1 aviso');
  expect(describeNotices([opened, luisNotice, luisNotice])).toBe('3 avisos, 2 nuevos');
});

it('una respuesta queda sin leer hasta que se vea la más nueva', () => {
  const answered = { ...luisNotice, ownerContact: makeContact('3005550178') };
  expect(isAnswerUnread(luisNotice)).toBe(false);
  expect(isAnswerUnread(answered)).toBe(true);
  const seen = { ...answered, finderSeenAt: new Date(Date.now() + 1000) };
  expect(isAnswerUnread(seen)).toBe(false);
  expect(isAnswerUnread({ ...seen, thankedAt: new Date(Date.now() + 2000) })).toBe(true);
});
