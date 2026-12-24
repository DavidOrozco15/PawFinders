import {
  areTogether,
  clusterPosts,
  defaultFilters,
  describeCount,
  describeDistance,
  describeKind,
  filterPosts,
  findNearest,
  findSimilar,
  getDistance,
  searchPosts,
  sortPosts,
  withDistance,
} from '@/lib/nearby';
import { miloPost } from '@/test/fake-data';

const home = { latitude: 7.1193, longitude: -73.1227 };
/** Un punto a esos kilómetros al norte. */
const north = (km: number) => ({ ...home, latitude: home.latitude + km / 111.195 });
const post = (id: string, km: number, changes = {}) => ({
  ...miloPost,
  id,
  location: north(km),
  ...changes,
});
const ids = (posts: { id: string }[]) => posts.map(({ id }) => id);

const posts = withDistance(
  [
    post('lejos', 4.9, { createdAt: new Date(2026, 0, 3) }),
    post('fuera', 5.1),
    post('perro', 1, { species: 'perro', createdAt: new Date(2026, 0, 1) }),
    post('encontrada', 2, { status: 'encontrada', createdAt: new Date(2026, 0, 2) }),
  ],
  home,
);

it('mide distancias', () => {
  expect(getDistance(home, north(2)) / 1000).toBeCloseTo(2, 2);
  // Centro de Bucaramanga a Piedecuesta.
  expect(getDistance(home, { latitude: 6.9873, longitude: -73.0495 }) / 1000).toBeCloseTo(16.8, 0);
});

it.each([
  [30, 'menos de 100 m'],
  [420, '400 m'],
  [949, '900 m'],
  [960, '1 km'],
  [2140, '2,1 km'],
  [9960, '10 km'],
  [16_800, '17 km'],
])('escribe %d metros', (meters, text) => expect(describeDistance(meters)).toBe(text));

it('filtra por distancia, especie y estado', () => {
  expect(ids(filterPosts(posts, defaultFilters))).toEqual(['lejos', 'perro', 'encontrada']);
  expect(ids(filterPosts(posts, { ...defaultFilters, km: 6 }))).toContain('fuera');
  expect(ids(filterPosts(posts, { ...defaultFilters, species: 'perro' }))).toEqual(['perro']);
  expect(ids(filterPosts(posts, { ...defaultFilters, status: 'encontrada' }))).toEqual([
    'encontrada',
  ]);
});

it('sin ubicación no filtra por distancia', () => {
  expect(filterPosts(withDistance(posts, null), { ...defaultFilters, km: 1 })).toHaveLength(4);
});

it('ordena por cercanía o por fecha', () => {
  const near = filterPosts(posts, defaultFilters);
  expect(ids(sortPosts(near, 'cerca'))).toEqual(['perro', 'encontrada', 'lejos']);
  expect(ids(sortPosts(near, 'recientes'))).toEqual(['lejos', 'encontrada', 'perro']);
});

it('encuentra el más cercano aunque quede fuera de la distancia', () => {
  expect(findNearest(posts, { species: 'gato', status: 'perdida', km: 1 })?.id).toBe('lejos');
  expect(findNearest(posts, { species: 'otra', status: null, km: 1 })).toBeUndefined();
});

it('busca sin tildes ni mayúsculas, por nombre, color o barrio', () => {
  const [simon] = withDistance([post('simon', 1, { name: 'Simón', color: 'Café' })], home);
  for (const text of ['SIMON', 'cafe', 'provenza', 'gato simón', '  ']) {
    expect(searchPosts([simon], text)).toHaveLength(1);
  }
  expect(searchPosts([simon], 'simon perro')).toHaveLength(0);
});

it('cuenta y nombra lo que se ve', () => {
  expect(describeCount(posts)).toBe('3 perdidas, 1 encontrada');
  expect(describeCount([])).toBe('Ninguna mascota');
  expect(describeKind({ ...defaultFilters, species: 'otra', status: 'perdida' })).toBe(
    'otras especies perdidas',
  );
  expect(describeKind({ ...defaultFilters, species: 'gato' })).toBe('gatos reportados');
});

describe('grupos de marcadores', () => {
  const near = withDistance([post('a', 0), post('b', 0.2), post('c', 3)], home);

  it('junta los que se taparían y los separa al acercar', () => {
    expect(clusterPosts(near, 0.09, 400).map((group) => group.posts.length)).toEqual([2, 1]);
    expect(clusterPosts(near, 0.005, 400)).toHaveLength(3);
  });

  it('no pierde ni repite reportes', () => {
    const many = withDistance(
      Array.from({ length: 60 }, (_, index) => post(`p${index}`, (index % 13) / 4)),
      home,
    );
    const members = clusterPosts(many, 0.05, 400).flatMap((group) => ids(group.posts));
    expect(members.sort()).toEqual(ids(many).sort());
  });

  it('sabe cuándo acercar el mapa ya no sirve', () => {
    expect(areTogether([home, north(0.01)])).toBe(true);
    expect(areTogether([home, north(0.1)])).toBe(false);
  });
});

describe('mascotas parecidas a una encontrada', () => {
  const day = 24 * 60 * 60 * 1000;
  const date = new Date(2026, 5, 15);
  const found = {
    species: 'gato',
    breed: '',
    sex: null,
    color: 'Negra con blanco',
    location: home,
    date,
  } as const;
  const lost = (id: string, km: number, changes = {}) =>
    post(id, km, { lostAt: new Date(date.getTime() - day), ...changes });

  it('pone primero las del mismo color y después las más cercanas', () => {
    const similar = findSimilar(
      [
        lost('naranja-cerca', 1),
        lost('negro-lejos', 4, { color: 'Negro' }),
        lost('blanca', 2, { color: 'Blanca' }),
      ],
      found,
      'luis',
    );
    expect(ids(similar)).toEqual(['blanca', 'negro-lejos', 'naranja-cerca']);
  });

  it.each([
    ['otra especie', lost('x', 1, { species: 'perro' })],
    ['una encontrada', lost('x', 1, { status: 'encontrada' })],
    ['a más de 5 km', lost('x', 5.1)],
    ['de hace más de 30 días', lost('x', 1, { lostAt: new Date(date.getTime() - 31 * day) })],
    ['una que se perdió después', lost('x', 1, { lostAt: new Date(date.getTime() + 2 * day) })],
    ['una propia', lost('x', 1, { ownerId: 'luis' })],
  ])('no muestra %s', (_, other) => {
    expect(findSimilar([other], found, 'luis')).toEqual([]);
  });
});
