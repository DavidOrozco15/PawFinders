import { useSyncExternalStore } from 'react';

import type { PersonalData, PersonalDataState } from '@/lib/personal-data';
import type { Pet } from '@/lib/pets';
import type { WithPhotos } from '@/lib/photo-list';
import type { NewPost, Post, PostContent, Return } from '@/lib/posts';
import type { Profile } from '@/lib/profile';
import type { Watched } from '@/lib/use-watched';

/** Seña secreta de cada publicación encontrada. */
let secretSigns: Record<string, string> = {};

type Data = {
  profile: Watched<Profile>;
  pets: Watched<Pet[]>;
  posts: Watched<Post[]>;
  personal: PersonalDataState;
};

const empty: Data = {
  profile: { data: { name: '', phone: '', birthDate: '', photoPath: null }, failed: false },
  pets: { data: [], failed: false },
  posts: { data: [], failed: false },
  personal: { complete: true, confirmed: true, unreachable: false },
};

let data = empty;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Reemplaza el perfil, las mascotas y las publicaciones en las pruebas de pantallas, con datos en memoria. */
export const fakeData = {
  get: () => data,
  set(changes: Partial<Data>) {
    data = { ...data, ...changes };
    listeners.forEach((listener) => listener());
  },
  setSecretSign(id: string, text: string) {
    secretSigns = { ...secretSigns, [id]: text };
    fakeData.set({});
  },
  reset() {
    secretSigns = {};
    fakeData.set(empty);
  },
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
  morePhotos: [],
};

export const fakeProfileModule = {
  useProfile: () => useSyncExternalStore(subscribe, () => data.profile),
};

export const fakePersonalDataModule = {
  watchPersonalData: (_: string, onChange: (state: PersonalDataState) => void) => {
    const send = () => onChange(data.personal);
    send();
    return subscribe(send);
  },
  saveProfile: jest.fn(async (_: string, values: PersonalData) => {
    fakeData.set({
      profile: { data: { ...values, photoPath: null }, failed: false },
      personal: { complete: true, confirmed: true, unreachable: false },
    });
  }),
};

export const fakePetsModule = {
  usePets: () => useSyncExternalStore(subscribe, () => data.pets),
  createPetId: () => 'nueva',
  savePet: jest.fn(async (_: string, id: string, values: Omit<Pet, 'id' | keyof WithPhotos>) => {
    const others = (data.pets.data ?? []).filter((pet) => pet.id !== id);
    fakeData.set({
      pets: {
        data: [...others, { ...values, id, photoPath: null, morePhotos: [] }],
        failed: false,
      },
    });
  }),
  deletePet: jest.fn(async (_: string, pet: Pet) => {
    const others = (data.pets.data ?? []).filter((item) => item.id !== pet.id);
    fakeData.set({ pets: { data: others, failed: false } });
  }),
};

export const miloPost: Post = {
  id: 'reporte-milo',
  ownerId: 'ana',
  petId: 'milo',
  status: 'perdida',
  name: 'Milo',
  species: 'gato',
  breed: 'Criollo',
  color: 'Naranja',
  sex: 'macho',
  photoPath: 'posts/ana/reporte-milo/1.jpg',
  morePhotos: [],
  location: { latitude: 7.12, longitude: -73.11 },
  place: 'Provenza',
  lostAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
  description: 'Collar verde',
  behavior: 'asustadiza',
  createdAt: new Date(Date.now() - 60 * 60 * 1000),
  updatedAt: null,
  confirmedAt: null,
  closedAt: null,
  returnedBy: null,
  removal: null,
  alertKm: 5,
};

const changePost = (id: string, changes: Partial<Post>) =>
  fakeData.set({
    posts: {
      data: data.posts.data?.map((post) => (post.id === id ? { ...post, ...changes } : post)),
      failed: false,
    },
  });

class FakePostLimitError extends Error {}

export const fakePostsModule = {
  PostLimitError: FakePostLimitError,
  useMyPosts: () => useSyncExternalStore(subscribe, () => data.posts),
  usePost: (id: string) => {
    const posts = useSyncExternalStore(subscribe, () => data.posts);
    return { data: posts.data?.find((post) => post.id === id) ?? null, failed: posts.failed };
  },
  watchActivePosts: (onChange: (posts: Post[], synced: boolean) => void) => {
    const send = () => {
      const { data: posts, failed } = data.posts;
      if (posts)
        onChange(
          posts.filter(({ status }) => status !== 'en-casa'),
          true,
        );
      else if (failed) onChange([], false);
    };
    send();
    return subscribe(send);
  },
  useSecretSign: (id: string) => {
    const sign = useSyncExternalStore(subscribe, () => secretSigns[id] ?? null);
    return { data: sign, failed: false };
  },
  createPostId: () => 'reporte-nuevo',
  publishPost: jest.fn(async (ownerId: string, { photos, secretSign, ...values }: NewPost) => {
    const post: Post = {
      ...values,
      ownerId,
      status: secretSign ? 'encontrada' : 'perdida',
      photoPath: `posts/${photos[0].uri}`,
      morePhotos: photos.slice(1).map(({ uri }) => `posts/${uri}`),
      createdAt: new Date(),
      updatedAt: null,
      confirmedAt: null,
      closedAt: null,
      returnedBy: null,
      removal: null,
      alertKm: 5,
    };
    if (secretSign) secretSigns = { ...secretSigns, [post.id]: secretSign };
    fakeData.set({ posts: { data: [...(data.posts.data ?? []), post], failed: false } });
  }),
  findLostPost: (posts: Post[] | undefined, petId: string) =>
    posts?.find((post) => post.petId === petId && post.status === 'perdida'),
  updatePost: jest.fn(async (post: Post, content: PostContent) => {
    changePost(post.id, content);
  }),
  closePost: jest.fn(async (id: string, returnedBy: Return | null) => {
    changePost(id, { status: 'en-casa', closedAt: new Date(), returnedBy });
  }),
  changeReach: jest.fn(async (id: string, alertKm: number) => {
    changePost(id, { alertKm });
  }),
  confirmPost: jest.fn(async (id: string) => {
    changePost(id, { confirmedAt: new Date() });
  }),
  deletePost: jest.fn(async ({ id }: Pick<Post, 'id'>) => {
    const others = (data.posts.data ?? []).filter((post) => post.id !== id);
    fakeData.set({ posts: { data: others, failed: false } });
  }),
};
