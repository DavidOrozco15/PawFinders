import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { fakeData, fakePostsModule, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-maps', () => jest.requireActual('@/test/fake-map').fakeMapsModule);
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));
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
  isLocationAllowed: jest.fn(async () => false),
  describeCoords: jest.fn(async () => null),
}));
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const open = async (path: string) => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app', { initialUrl: '/' });
  await act(async () => router.push(path as '/'));
};
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  await AsyncStorage.clear();
  fakeData.set({
    posts: { data: [miloPost], failed: false },
  });
});

const DAY = 24 * 60 * 60 * 1000;
const old = (days: number, changes = {}) => ({
  ...miloPost,
  createdAt: new Date(Date.now() - days * DAY),
  lostAt: new Date(Date.now() - days * DAY),
  ...changes,
});
const setPosts = (...posts: (typeof miloPost)[]) =>
  fakeData.set({ posts: { data: posts, failed: false } });
const ASK = '¿Sigues buscando a Milo?';
const OFF = 'Milo ya no está en el mapa';

it('antes de una semana no pregunta nada', async () => {
  setPosts(old(6));
  await open('/mis-publicaciones');
  expect(screen.queryByText(ASK)).toBeNull();
});

it('a la semana pregunta, y con un toque el reporte queda al día', async () => {
  setPosts(old(8));
  await open('/publicacion/reporte-milo/busqueda');
  await press('Sí, sigo buscando');
  expect(fakePostsModule.confirmPost).toHaveBeenCalledWith('reporte-milo');
  expect(await screen.findByText(/^Listo, está en el mapa/)).toBeOnTheScreen();
  expect(screen.queryByText(ASK)).toBeNull();
});

it('si no se puede guardar, lo dice y vuelve a preguntar', async () => {
  setPosts(old(8));
  fakePostsModule.confirmPost.mockRejectedValueOnce({ code: 'unavailable' });
  await open('/publicacion/reporte-milo/busqueda');
  await press('Sí, sigo buscando');
  expect(screen.getByText(ASK)).toBeOnTheScreen();
  expect(screen.queryByText(/^Listo/)).toBeNull();
});

it('desde la pregunta se cierra el caso', async () => {
  setPosts(old(8));
  await open('/mis-publicaciones');
  await press('Ya lo encontré');
  await at('/publicacion/reporte-milo/cerrar');
});

it('la pregunta también está en Avisos y abre el reporte', async () => {
  setPosts(old(8));
  await open('/avisos');
  await press(`${ASK}. Sin leer`);
  await at('/publicacion/reporte-milo');
  expect(screen.getByRole('button', { name: 'Sí, sigo buscando' })).toBeOnTheScreen();
});

it('a los 30 días sale del mapa, su dueño lo sigue viendo y lo devuelve', async () => {
  setPosts(old(31));
  await open('/buscar');
  expect(screen.queryByText('Milo')).toBeNull();
  await act(async () => router.push('/mis-publicaciones'));
  expect(screen.getByText('Fuera del mapa')).toBeOnTheScreen();
  expect(screen.getByText(OFF)).toBeOnTheScreen();
  await press('Volver al mapa');
  await waitFor(() => expect(screen.queryByText('Fuera del mapa')).toBeNull());
  await act(async () => router.push('/buscar'));
  expect(screen.getByText('Milo')).toBeOnTheScreen();
});

it('el inicio también lo dice', async () => {
  setPosts(old(31));
  await open('/');
  expect(screen.getByText(OFF)).toBeOnTheScreen();
  expect(screen.getByText('Buscas a Milo')).toBeOnTheScreen();
});

it('una semana después de salir del mapa deja de insistir, pero se puede volver', async () => {
  setPosts(old(40));
  await open('/');
  expect(screen.queryByText(OFF)).toBeNull();
  expect(screen.getByText(/^Fuera del mapa/)).toBeOnTheScreen();
  await act(async () => router.push('/avisos'));
  await press(OFF);
  await at('/publicacion/reporte-milo');
  expect(screen.getByRole('button', { name: 'Volver al mapa' })).toBeOnTheScreen();
});

it('otra persona que llega por un enlace todavía puede avisar', async () => {
  setPosts(old(31, { ownerId: 'eva' }));
  await open('/publicacion/reporte-milo');
  expect(screen.getByText(/ya no está en el mapa/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Volver al mapa' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Está conmigo' })).toBeEnabled();
});
