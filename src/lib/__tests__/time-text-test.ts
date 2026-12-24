import { describeDay, describeElapsed, describeHour } from '../time-text';

const now = new Date(2026, 11, 23, 16, 30);

it.each([
  [new Date(2026, 11, 23, 0, 5), 'Hoy'],
  [new Date(2026, 11, 22, 23, 55), 'Ayer'],
  [new Date(2026, 11, 21, 12), 'Lunes 21 de diciembre'],
  [new Date(2025, 11, 31, 12), 'Miércoles 31 de diciembre de 2025'],
])('nombra el día %s', (date, text) => {
  expect(describeDay(date, now)).toBe(text);
});

it.each([
  [0, 5, '12:05 a. m.'],
  [9, 0, '9:00 a. m.'],
  [12, 0, '12:00 p. m.'],
  [16, 30, '4:30 p. m.'],
])('escribe las %i:%i', (hours, minutes, text) => {
  expect(describeHour(new Date(2026, 0, 1, hours, minutes))).toBe(text);
});

it.each([
  [-5, 'hace un momento'],
  [1, 'hace 1 minuto'],
  [59, 'hace 59 minutos'],
  [60, 'hace 1 hora'],
  [150, 'hace 2 horas'],
  [24 * 60, 'hace 1 día'],
  [72 * 60, 'hace 3 días'],
])('hace %i minutos', (minutes, text) => {
  expect(describeElapsed(new Date(now.getTime() - minutes * 60_000), now)).toBe(text);
});
