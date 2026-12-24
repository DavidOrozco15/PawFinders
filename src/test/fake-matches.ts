import type { Match, watchMatches } from '@/lib/matches';

let matches: Match[] = [];
const listeners = new Set<() => void>();

/** Reemplaza las coincidencias en las pruebas de pantallas, con datos en memoria. */
export const fakeMatches = {
  get: () => matches,
  set(next: Match[]) {
    matches = next;
    listeners.forEach((listener) => listener());
  },
  reset() {
    listeners.clear();
    matches = [];
  },
};

const change = (id: string, changes: Partial<Match>) =>
  fakeMatches.set(matches.map((match) => (match.id === id ? { ...match, ...changes } : match)));

/** Eva encontró un gato que se parece a Milo. */
export const miloMatch: Match = {
  id: 'reporte-milo_encontrado',
  lostId: 'reporte-milo',
  foundId: 'encontrado',
  foundOwnerId: 'eva',
  petName: 'Milo',
  species: 'gato',
  sex: null,
  breed: 'Criollo',
  color: 'Amarillo',
  photoPath: 'posts/eva/encontrado/1.jpg',
  place: 'Cabecera',
  foundAt: new Date(Date.now() - 30 * 60_000),
  distance: 1240,
  createdAt: new Date(Date.now() - 60_000),
  openedAt: null,
  dismissedAt: null,
};

const watch: typeof watchMatches = (_, onChange) => {
  const send = () => onChange({ data: matches, failed: false });
  send();
  listeners.add(send);
  return () => {
    listeners.delete(send);
  };
};

export const fakeMatchesModule = {
  watchMatches: watch,
  markMatch: jest.fn(async (_: string, id: string) => change(id, { openedAt: new Date() })),
  dismissMatch: jest.fn(async (_: string, id: string, dismissed: boolean) =>
    change(id, { dismissedAt: dismissed ? new Date() : null }),
  ),
};
