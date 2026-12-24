import type { Post } from '@/lib/posts';
import type { NewSighting, Sighting } from '@/lib/sightings';

let sightings: Sighting[] = [];
let failed = false;
const listeners = new Set<() => void>();

/** Reemplaza las pistas en las pruebas de pantallas, con datos en memoria. */
export const fakeSightings = {
  get: () => sightings,
  set(next: Sighting[]) {
    sightings = next;
    failed = false;
    listeners.forEach((listener) => listener());
  },
  fail() {
    failed = true;
    listeners.forEach((listener) => listener());
  },
  reset() {
    listeners.clear();
    sightings = [];
    failed = false;
    fakeSightingsModule.isSightingLimitReached.mockImplementation(async () => false);
  },
};

/** Alguien vio a Milo, la mascota de Ana, al sur de donde se perdió. */
export const miloSighting: Sighting = {
  id: 'pista-uno',
  postId: 'reporte-milo',
  petName: 'Milo',
  ownerId: 'ana',
  spotterId: 'luis',
  location: { latitude: 7.115, longitude: -73.11 },
  place: 'Parque San Pío',
  seenAt: new Date(Date.now() - 20 * 60_000),
  direction: 'sur',
  note: '',
  photoPath: null,
  createdAt: new Date(Date.now() - 15 * 60_000),
  openedAt: null,
};

class FakeSightingLimitError extends Error {}

export const fakeSightingsModule = {
  MAX_SIGHTINGS: 10,
  SightingLimitError: FakeSightingLimitError,
  createSightingId: () => 'pista-nueva',
  isSightingLimitReached: jest.fn(async () => false),
  watchSightings: (
    role: 'ownerId' | 'spotterId',
    uid: string,
    onChange: (state: { data?: Sighting[]; failed: boolean }) => void,
  ) => {
    const send = () =>
      onChange(
        failed
          ? { failed }
          : { data: sightings.filter((sighting) => sighting[role] === uid), failed: false },
      );
    send();
    listeners.add(send);
    return () => {
      listeners.delete(send);
    };
  },
  sendSighting: jest.fn(
    async (spotterId: string, post: Post, { photo, ...content }: NewSighting) => {
      fakeSightings.set([
        ...sightings,
        {
          ...content,
          photoPath: photo.uri && `sightings/${photo.uri}`,
          postId: post.id,
          petName: post.name,
          ownerId: post.ownerId,
          spotterId,
          createdAt: new Date(),
          openedAt: null,
        },
      ]);
    },
  ),
  deleteSighting: jest.fn(async ({ id }: Pick<Sighting, 'id'>) => {
    fakeSightings.set(sightings.filter((sighting) => sighting.id !== id));
  }),
  markSighting: jest.fn(async (id: string) => {
    fakeSightings.set(
      sightings.map((item) => (item.id === id ? { ...item, openedAt: new Date() } : item)),
    );
  }),
};
