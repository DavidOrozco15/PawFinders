import { comparePosts } from '@/lib/posts';
import { miloPost } from '@/test/fake-data';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/network', () => ({}));
jest.mock('@/lib/firebase', () => ({}));

it('ordena primero las activas y luego las más recientes', () => {
  const day = (date: number) => new Date(2026, 11, date);
  const posts = [
    { ...miloPost, id: 'cerrada', status: 'en-casa' as const, closedAt: day(20) },
    { ...miloPost, id: 'activa-vieja', createdAt: day(1) },
    { ...miloPost, id: 'cerrada-ayer', status: 'en-casa' as const, closedAt: day(22) },
    { ...miloPost, id: 'activa-nueva', createdAt: day(5) },
  ];
  expect(posts.sort(comparePosts).map(({ id }) => id)).toEqual([
    'activa-nueva',
    'activa-vieja',
    'cerrada-ayer',
    'cerrada',
  ]);
});
