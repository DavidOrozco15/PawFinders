import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { fakeData, fakePostsModule, milo, miloPost } from '@/test/fake-data';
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
const write = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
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
    pets: { data: [milo], failed: false },
    posts: { data: [miloPost], failed: false },
  });
});

it('sin publicaciones invita a registrar la mascota', async () => {
  fakeData.set({ posts: { data: [], failed: false } });
  await open('/mis-publicaciones');
  expect(screen.getByText('No has publicado ninguna mascota')).toBeOnTheScreen();
  await press('Registrar mi mascota');
  await at('/mascota/nueva');
});

it('sin conexión no dice que no hay publicaciones', async () => {
  fakeData.set({ posts: { failed: true } });
  await open('/mis-publicaciones');
  expect(screen.getByText('No pudimos traer tus datos')).toBeOnTheScreen();
  expect(screen.queryByText('No has publicado ninguna mascota')).toBeNull();
});

it('edita un reporte y vuelve a la lista', async () => {
  await open('/mis-publicaciones');
  await press('Editar');
  await at('/publicacion/reporte-milo/editar');
  await write('Descripción', 'Llámame al 300 555 0142');
  await press('Guardar cambios');
  expect(fakePostsModule.updatePost).not.toHaveBeenCalled();
  await write('Descripción', 'Collar rojo');

  await press('Cambiar la última ubicación');
  await act(async () =>
    screen
      .getByLabelText('Mapa para marcar el último lugar')
      .props.onRegionChangeComplete({ latitude: 7.2, longitude: -73.2 }),
  );
  // Sin un nombre nuevo para el punto, no borra el que escribió la persona.
  expect(screen.getByLabelText('Barrio o punto de referencia')).toHaveDisplayValue('Provenza');
  await press('Usar este lugar');

  await press('Guardar cambios');
  await at('/mis-publicaciones');
  expect(fakePostsModule.updatePost).toHaveBeenCalledWith(
    miloPost,
    expect.objectContaining({
      name: 'Milo',
      description: 'Collar rojo',
      place: 'Provenza',
      location: { latitude: 7.2, longitude: -73.2 },
      lostAt: miloPost.lostAt,
    }),
    [{ path: miloPost.photoPath, uri: null }],
    null,
  );
});

it('si no se puede guardar, conserva lo escrito', async () => {
  fakePostsModule.updatePost.mockRejectedValueOnce({ code: 'unavailable' });
  await open('/publicacion/reporte-milo/editar');
  await write('Descripción', 'Collar rojo');
  await press('Guardar cambios');
  expect(await screen.findByText(/No pudimos guardar/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Descripción')).toHaveDisplayValue('Collar rojo');
});

it('pregunta antes de eliminar', async () => {
  await open('/publicacion/reporte-milo/editar');
  await press('Eliminar reporte');
  await press('Conservar');
  expect(fakePostsModule.deletePost).not.toHaveBeenCalled();
  await press('Eliminar reporte');
  await press('Sí, eliminar');
  await at('/mis-publicaciones');
  expect(screen.getByText('No has publicado ninguna mascota')).toBeOnTheScreen();
});

it('cierra el caso, muestra el reencuentro y la mascota vuelve a estar en casa', async () => {
  await open('/mis-publicaciones');
  await press('Abrir panel');
  await at('/publicacion/reporte-milo/busqueda');
  await press('Ya lo encontré');
  await at('/publicacion/reporte-milo/cerrar');
  expect(screen.getByText('¿Milo ya está en casa?')).toBeOnTheScreen();
  await press('¿Cómo volvió? (opcional): Volvió solo');
  await press('Sí, ya está en casa');
  await at('/publicacion/reporte-milo/reencuentro');
  expect(fakePostsModule.closePost).toHaveBeenCalledWith('reporte-milo', 'sola');
  expect(screen.getByText('Milo volvió a casa')).toBeOnTheScreen();

  await press('Ver mis publicaciones');
  await at('/mis-publicaciones');
  expect(screen.getByText('En casa')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  await press('Ver reporte');
  await at('/publicacion/reporte-milo');
  expect(screen.getByText('Milo ya está en casa')).toBeOnTheScreen();
  expect(screen.queryByText('Provenza')).toBeNull();

  await act(async () => router.push('/mis-mascotas'));
  expect(screen.getByText('En casa')).toBeOnTheScreen();
  expect(screen.queryByText('Perdido')).toBeNull();
});

it('no deja editar ni cerrar el reporte de otra persona', async () => {
  fakeData.set({ posts: { data: [{ ...miloPost, ownerId: 'luis' }], failed: false } });
  await open('/publicacion/reporte-milo/editar');
  await at('/publicacion/reporte-milo');
  expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  await act(async () => router.push('/publicacion/reporte-milo/cerrar'));
  await at('/publicacion/reporte-milo');
});
