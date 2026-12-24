import type { IconName } from '@/components/icon';

import type { Announcement, AnnouncementKind } from './announcements';
import { describeDay, describeHour, isSameDay } from './time-text';

export const announcementKinds: Record<AnnouncementKind, { label: string; icon: IconName }> = {
  evento: { label: 'Evento', icon: 'calendario' },
  noticia: { label: 'Noticia', icon: 'anuncio' },
  consejo: { label: 'Consejo', icon: 'corazon' },
};

/** "Hoy, 4:00 p. m.", "Mañana, 9:30 a. m." o "Sábado 9 de enero, 9:30 a. m.". */
export function describeStart(date: Date, now: Date): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const day = isSameDay(date, tomorrow) ? 'Mañana' : describeDay(date, now);
  // Con espacios que no se parten: "a. m." queda en una sola línea.
  return `${day}, ${describeHour(date).replaceAll(' ', '\u00a0')}`;
}

/** Lo que va bajo el título: la fecha y el lugar de un evento, o el comienzo del texto. */
export const describeAnnouncement = ({ startsAt, place, text }: Announcement, now: Date): string =>
  startsAt
    ? [describeStart(startsAt, now), place].filter(Boolean).join(', ')
    : (text.split('\n').find((line) => line.trim()) ?? '');

/** Primero los eventos, del más cercano al más lejano. Lo demás, del más reciente al más antiguo. */
export function groupAnnouncements(announcements: Announcement[]) {
  const events = announcements
    .filter(({ startsAt }) => startsAt)
    .sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime());
  return { events, news: announcements.filter(({ startsAt }) => !startsAt) };
}
