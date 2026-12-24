import type { Announcement, watchAnnouncements } from '@/lib/announcements';

let announcements: Announcement[] = [];
const listeners = new Set<() => void>();

/** Reemplaza los anuncios en las pruebas de pantallas, con datos en memoria. */
export const fakeAnnouncements = {
  set(next: Announcement[]) {
    announcements = next;
    listeners.forEach((listener) => listener());
  },
  reset() {
    listeners.clear();
    announcements = [];
  },
};

const DAY = 24 * 60 * 60_000;

export const walkEvent: Announcement = {
  id: 'caminata',
  kind: 'evento',
  title: 'Caminata con mascotas',
  text: 'Trae agua y correa.',
  photoPath: null,
  startsAt: new Date(Date.now() + 2 * DAY),
  place: 'Parque San Pío',
  link: 'https://ejemplo.com/caminata',
  until: new Date(Date.now() + 3 * DAY),
  createdAt: new Date(Date.now() - 2 * 60_000),
};

export const fireworksTip: Announcement = {
  id: 'polvora',
  kind: 'consejo',
  title: 'Cuida a tu mascota de la pólvora',
  text: 'Pasea temprano.\nCierra las puertas.',
  photoPath: null,
  startsAt: null,
  place: '',
  link: '',
  until: new Date(Date.now() + 10 * DAY),
  createdAt: new Date(Date.now() - 60_000),
};

const watch: typeof watchAnnouncements = (_, onChange) => {
  const send = () => onChange({ data: announcements, failed: false });
  send();
  listeners.add(send);
  return () => {
    listeners.delete(send);
  };
};

export const fakeAnnouncementsModule = { watchAnnouncements: watch };
