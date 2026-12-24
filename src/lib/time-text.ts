const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const weekdays = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const months = [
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

export const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "8 de diciembre", con el año si es otro. */
export function describeDate(date: Date, now = new Date()): string {
  const text = `${date.getDate()} de ${months[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? text : `${text} de ${date.getFullYear()}`;
}

/** "Hoy", "Ayer" o "Lunes 21 de diciembre". */
export function describeDay(date: Date, now = new Date()): string {
  if (isSameDay(date, now)) return 'Hoy';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'Ayer';
  const weekday = weekdays[date.getDay()];
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${describeDate(date, now)}`;
}

/** "4:30 p. m.". */
export function describeHour(date: Date): string {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'a. m.' : 'p. m.'}`;
}

/** "hace 2 horas". */
export function describeElapsed(date: Date, now = new Date()): string {
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < MINUTE) return 'hace un momento';
  const [amount, unit] =
    elapsed < HOUR
      ? [Math.floor(elapsed / MINUTE), 'minuto']
      : elapsed < DAY
        ? [Math.floor(elapsed / HOUR), 'hora']
        : [Math.floor(elapsed / DAY), 'día'];
  return `hace ${amount} ${unit}${amount === 1 ? '' : 's'}`;
}
