import { useSyncExternalStore } from 'react';

import type { Pet } from '@/lib/pets';
import type { Profile } from '@/lib/profile';
import type { Watched } from '@/lib/use-watched';

type Data = { profile: Watched<Profile>; pets: Watched<Pet[]> };

const empty: Data = {
  profile: { data: { name: '', phone: '', photoPath: null }, failed: false },
  pets: { data: [], failed: false },
};

let data = empty;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Reemplaza el perfil y las mascotas en las pruebas de pantallas, con datos en memoria. */
export const fakeData = {
  get: () => data,
  set(changes: Partial<Data>) {
    data = { ...data, ...changes };
    listeners.forEach((listener) => listener());
  },
  reset: () => fakeData.set(empty),
};

export const milo: Pet = {
  id: 'milo',
  name: 'Milo',
  species: 'gato',
  breed: 'Criollo',
  color: 'Naranja',
  sex: 'macho',
  birthYear: new Date().getFullYear() - 3,
  marks: 'Punta de la cola blanca',
  microchip: '',
  neutered: true,
  allergies: '',
  secretSign: 'Lunar en la pata',
  photoPath: null,
};

export const fakeProfileModule = {
  useProfile: () => useSyncExternalStore(subscribe, () => data.profile),
  saveProfile: jest.fn(async (_: string, values: Pick<Profile, 'name' | 'phone'>) => {
    fakeData.set({ profile: { data: { ...values, photoPath: null }, failed: false } });
  }),
};

export const fakePetsModule = {
  usePets: () => useSyncExternalStore(subscribe, () => data.pets),
  createPetId: () => 'nueva',
  savePet: jest.fn(async (_: string, id: string, values: Omit<Pet, 'id' | 'photoPath'>) => {
    const others = (data.pets.data ?? []).filter((pet) => pet.id !== id);
    fakeData.set({
      pets: { data: [...others, { ...values, id, photoPath: null }], failed: false },
    });
  }),
  deletePet: jest.fn(async (_: string, pet: Pet) => {
    const others = (data.pets.data ?? []).filter((item) => item.id !== pet.id);
    fakeData.set({ pets: { data: others, failed: false } });
  }),
};
