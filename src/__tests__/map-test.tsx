import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import * as location from '@/lib/location';
import type { Position } from '@/lib/location';
import { setMapFilters } from '@/lib/map-filters';
import { defaultFilters } from '@/lib/nearby';
import { fakeData, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';
import { animateToRegion } from '@/test/fake-map';
import { network } from '@/test/fake-network';

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-maps', () => jest.requireActual('@/test/fake-map').fakeMapsModule);
jest.mock('@/lib/network', () => jest.requireActual('@/test/fake-network').fakeNetworkModule);
jest.mock('@/lib/moderation', () => ({
  ...jest.requireActual('@/lib/moderation'),
  ...jest.requireActual('@/test/fake-firebase').fakeModerationModule,
}));
jest.mock('firebase/auth', () => jest.requireActual('@/test/fake-firebase').fakeAuthModule);
jest.mock('@/lib/firebase', () => jest.requireActual('@/test/fake-firebase').fakeFirebaseModule);
jest.mock('@/lib/profile', () => jest.requireActual('@/test/fake-data').fakeProfileModule);
jest.mock(
  '@/lib/personal-data',
  () => jest.requireActual('@/test/fake-data').fakePersonalDataModule,
);
jest.mock('@/lib/pets', () => jest.requireActual('@/test/fake-data').fakePetsModule);
jest.mock('@/lib/posts', () => jest.requireActual('@/test/fake-data').fakePostsModule);
jest.mock('@/lib/notices', () => jest.requireActual('@/test/fake-notices').fakeNoticesModule);
jest.mock(
  '@/lib/alert-settings',
  () => jest.requireActual('@/test/fake-alerts').fakeSettingsModule,
);
jest.mock('@/lib/blocked-people', () => jest.requireActual('@/test/fake-blocks').fakeBlocksModule);
jest.mock('@/lib/near-alerts', () => jest.requireActual('@/test/fake-alerts').fakeNearModule);
jest.mock('@/lib/matches', () => jest.requireActual('@/test/fake-matches').fakeMatchesModule);
jest.mock(
  '@/lib/announcements',
  () => jest.requireActual('@/test/fake-announcements').fakeAnnouncementsModule,
);
jest.mock(
  '@/lib/complaints',
  () => jest.requireActual('@/test/fake-complaints').fakeComplaintsModule,
);
jest.mock('@/lib/claims', () => jest.requireActual('@/test/fake-claims').fakeClaimsModule);
jest.mock('@/lib/sightings', () => jest.requireActual('@/test/fake-sightings').fakeSightingsModule);
jest.mock('@/lib/photos', () => ({
  getPhotoUrl: jest.fn(async () => 'http://fotos/guardada.jpg'),
}));
jest.mock('@/lib/location', () => ({
  BUCARAMANGA: { latitude: 7.1193, longitude: -73.1227 },
  isLocationAllowed: jest.fn(),
  askForLocation: jest.fn(),
  watchPosition: jest.fn(),
  describeCoords: jest.fn(async () => null),
}));
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const { isLocationAllowed, watchPosition } = jest.mocked(location);
const here = { latitude: 7.12, longitude: -73.12 };
const stopWatching = jest.fn();

const at = (km: number) => ({ ...here, latitude: here.latitude + km / 111.195 });
const post = (id: string, name: string, km: number, changes = {}) => ({
  ...miloPost,
  id,
  name,
  ownerId: 'vecina',
  location: at(km),
  ...changes,
});
const toby = post('toby', 'Toby', 0.4, { species: 'perro', breed: 'Criollo', color: 'Café' });
const misu = post('misu', 'Misu', 1.5, { sex: 'hembra' });
const nube = post('nube', 'Nube', 7, { species: 'otra', breed: 'Conejo' });
const setPosts = (...posts: (typeof toby)[]) =>
  act(async () => fakeData.set({ posts: { data: posts, failed: false } }));

const locate = (accuracy = 5) => {
  isLocationAllowed.mockResolvedValue(true);
  watchPosition.mockImplementation((onChange: (position: Position) => void) => {
    onChange({ coords: here, accuracy });
    return stopWatching;
  });
};

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const openMap = async () => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app');
  await waitFor(() => expect(screen).toHavePathname('/'));
  await fireEvent.press(screen.getByRole('tab', { name: 'Mapa' }));
  await waitFor(() => expect(screen).toHavePathname('/mapa'));
};
/** Marcadores del mapa grande: sus reportes y el punto de la persona. */
const getMap = () => screen.getByLabelText('Mapa con las mascotas perdidas y encontradas');

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  network.reset();
  setMapFilters(defaultFilters);
  await AsyncStorage.clear();
  fakeData.set({ posts: { data: [toby, misu, nube], failed: false } });
  locate();
});

it('cuenta los reportes cercanos en el inicio y en el mapa', async () => {
  await openMap();
  expect(await screen.findByText('2 perdidas')).toBeOnTheScreen();
  expect(
    screen.getByText('2 perdidas a menos de 5 km', { includeHiddenElements: true }),
  ).toBeTruthy();
});

it('muestra en el inicio la mascota que la persona busca', async () => {
  fakeData.set({ posts: { data: [{ ...miloPost, ownerId: 'ana' }], failed: false } });
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app');
  await fireEvent.press(await screen.findByText('Buscas a Milo'));
  await waitFor(() => expect(screen).toHavePathname('/publicacion/reporte-milo/busqueda'));
});

it('deja de leer el GPS al salir de las pantallas que lo usan', async () => {
  await openMap();
  stopWatching.mockClear();
  await fireEvent.press(screen.getByRole('tab', { name: 'Perfil' }));
  expect(stopWatching).toHaveBeenCalledTimes(1);
});

it('filtra por especie y avisa si no queda ninguna', async () => {
  await openMap();
  await press('Filtros: Todas');
  await press('Especie: Perros');
  await press('Ver 1 mascota');
  expect(screen.getByText('1 perdida')).toBeOnTheScreen();

  await press('Filtros: Perros');
  await press('Especie: Otros');
  await press('Sin mascotas con estos filtros');
  expect(screen.getByText(/El reporte más cercano está a 7 km/)).toBeOnTheScreen();
  await press('Buscar hasta 7 km');
  expect(screen.getByText('1 perdida')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Filtros: A 7 km' })).toBeOnTheScreen();
});

it('abre la tarjeta de un marcador y desde ella el detalle', async () => {
  await openMap();
  // Los marcadores se agrupan según el ancho del mapa.
  const frame = getMap().parent;
  if (!frame) throw new Error('Falta el marco del mapa.');
  await fireEvent(frame, 'layout', { nativeEvent: { layout: { width: 400, height: 800 } } });
  const marker = screen
    .getAllByTestId('marcador')
    .find(({ props }) => props.coordinate.latitude === toby.location.latitude);
  await act(async () => marker?.props.onPress({ stopPropagation: () => {} }));
  expect(screen.getByText('Perro criollo, café. A 400 m de ti.')).toBeOnTheScreen();
  await press('Ver detalle');
  await waitFor(() => expect(screen).toHavePathname('/publicacion/toby'));
});

it('agrega un reporte nuevo sin mover el mapa y lo retira al llegar a casa', async () => {
  await openMap();
  await act(async () => getMap().props.onMapReady());
  animateToRegion.mockClear();
  const tigre = post('tigre', 'Tigre', 0.3, { createdAt: new Date() });

  await setPosts(tigre, toby, misu);
  expect(screen.getByText('3 perdidas')).toBeOnTheScreen();
  expect(screen.getByText('Nuevo reporte a 300 m')).toBeOnTheScreen();
  expect(animateToRegion).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Ver'));
  expect(screen.getByText('Tigre')).toBeOnTheScreen();
  expect(animateToRegion).toHaveBeenCalledTimes(1);

  await setPosts({ ...tigre, status: 'en-casa' as const }, toby, misu);
  expect(screen.queryByText('Tigre')).toBeNull();
  expect(screen.getByText('2 perdidas')).toBeOnTheScreen();
});

it('no anuncia como nuevo el reporte propio', async () => {
  await openMap();
  await setPosts(post('mia', 'Mía', 0.3, { ownerId: 'ana', createdAt: new Date() }), toby, misu);
  expect(screen.queryByText(/Nuevo reporte/)).toBeNull();
});

it('sin permiso explica para qué es la ubicación y muestra toda la ciudad', async () => {
  isLocationAllowed.mockResolvedValue(false);
  await openMap();
  expect(await screen.findByText('Mira qué mascotas se perdieron cerca')).toBeOnTheScreen();
  await press('Ahora no');
  expect(screen.getByText('No sabemos dónde estás')).toBeOnTheScreen();
  expect(screen.getByText('3 perdidas')).toBeOnTheScreen();
  expect(watchPosition).not.toHaveBeenCalled();
});

it('sin internet avisa que los reportes pueden estar atrasados', async () => {
  await openMap();
  await act(async () => network.setOffline(true));
  expect(screen.getByText(/Ves los reportes guardados/)).toBeOnTheScreen();
  expect(screen.getByText('2 perdidas')).toBeOnTheScreen();
  await act(async () => network.setOffline(false));
  expect(screen.queryByText(/Ves los reportes guardados/)).toBeNull();
});

it('sin internet ni reportes guardados no muestra un mapa vacío', async () => {
  network.offline = true;
  fakeData.set({ posts: { failed: true } });
  await openMap();
  expect(screen.getByText('No hay internet')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Publicar mascota perdida' })).toBeOnTheScreen();
});

it('lista los reportes por cercanía y los busca', async () => {
  await openMap();
  await press('Ver como lista');
  await waitFor(() => expect(screen).toHavePathname('/buscar'));
  const getRows = () =>
    screen
      .getAllByRole('button', { name: /Ver el reporte de/ })
      .map((row) => row.props.accessibilityLabel);
  expect(getRows()).toEqual(['Ver el reporte de Toby', 'Ver el reporte de Misu']);
  await fireEvent.changeText(screen.getByLabelText('Buscar'), 'misu');
  expect(getRows()).toEqual(['Ver el reporte de Misu']);
  await fireEvent.changeText(screen.getByLabelText('Buscar'), 'loro');
  expect(screen.getByText('No encontramos esa mascota')).toBeOnTheScreen();
});
