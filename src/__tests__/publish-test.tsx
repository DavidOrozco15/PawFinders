import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { clearDraft } from '@/lib/post-draft';
import { fakeData, fakePostsModule, milo, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-maps', () => {
  const { View } = jest.requireActual('react-native');
  const { useImperativeHandle } = jest.requireActual('react');
  return function FakeMap({ ref, ...props }: { ref: unknown }) {
    useImperativeHandle(ref, () => ({ animateToRegion: jest.fn() }));
    return <View {...props} />;
  };
});
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));
jest.mock('firebase/auth', () => jest.requireActual('@/test/fake-firebase').fakeAuthModule);
jest.mock('@/lib/firebase', () => jest.requireActual('@/test/fake-firebase').fakeFirebaseModule);
jest.mock('@/lib/profile', () => jest.requireActual('@/test/fake-data').fakeProfileModule);
jest.mock('@/lib/pets', () => jest.requireActual('@/test/fake-data').fakePetsModule);
jest.mock('@/lib/posts', () => jest.requireActual('@/test/fake-data').fakePostsModule);
jest.mock('@/lib/photos', () => ({
  openPicker: jest.fn(async () => ({ uri: 'file:///original.heic' })),
  preparePhoto: jest.fn(async () => 'file:///lista.jpg'),
  getPhotoUrl: jest.fn(async () => 'http://fotos/guardada.jpg'),
}));
jest.mock('@/lib/location', () => ({
  BUCARAMANGA: { latitude: 7.1193, longitude: -73.1227 },
  isLocationAllowed: jest.fn(async () => false),
  askForLocation: jest.fn(async () => true),
  getCurrentCoords: jest.fn(async () => ({ latitude: 7.05, longitude: -73.09 })),
  describeCoords: jest.fn(async () => 'Cañaveral, Floridablanca'),
}));
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const { askForLocation, describeCoords } = jest.requireMock('@/lib/location');
const miloWithPhoto = { ...milo, photoPath: 'users/ana/pets/milo/1.jpg' };

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const write = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const open = async (path: string) => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app', { initialUrl: '/' });
  await act(async () => router.push(path as '/'));
};
const moveMap = (latitude: number, longitude: number) =>
  act(async () => {
    screen
      .getByLabelText('Mapa para marcar el último lugar')
      .props.onRegionChangeComplete({ latitude, longitude });
  });
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  clearDraft('ana');
  await AsyncStorage.clear();
});

it('publica en 3 pasos una mascota sin ficha', async () => {
  await open('/publicar/mascota');
  await at('/publicar/datos');
  await press('Seguir');
  expect(screen.getByText('Para seguir falta la foto y la especie.')).toBeOnTheScreen();

  await press('Agregar foto');
  await press('Elegir de la galería');
  expect(await screen.findByRole('button', { name: 'Cambiar foto' })).toBeOnTheScreen();
  await press('Especie: Perro');
  await write('Nombre (opcional)', 'Canela');
  await press('Seguir');
  await at('/publicar/lugar');

  // El mapa avisa su centro al abrir, y eso no cuenta como elegir un lugar.
  await moveMap(7.1193, -73.1227);
  await press('Usar este lugar');
  expect(screen.getByText('Mueve el mapa hasta el último lugar donde la viste')).toBeOnTheScreen();
  await moveMap(7.1, -73.1);
  expect(screen.getByLabelText('Barrio o punto de referencia')).toHaveDisplayValue(
    'Cañaveral, Floridablanca',
  );
  await press('Usar este lugar');
  await at('/publicar/detalles');

  await write('Descripción', 'Llamar al 300 555 0142');
  await press('Publicar ahora');
  expect(screen.getByText(/Quita el teléfono/)).toBeOnTheScreen();
  expect(fakePostsModule.publishPost).not.toHaveBeenCalled();
  await write('Descripción', 'Collar verde');
  await press('Si alguien la ve: Es mansa');
  await press('Publicar ahora');
  await at('/publicar/listo');
  expect(fakePostsModule.publishPost).toHaveBeenCalledWith(
    'ana',
    expect.objectContaining({
      id: 'reporte-nuevo',
      petId: null,
      name: 'Canela',
      species: 'perro',
      photo: { path: null, uri: 'file:///lista.jpg' },
      location: { latitude: 7.1, longitude: -73.1 },
      place: 'Cañaveral, Floridablanca',
      description: 'Collar verde',
      behavior: 'mansa',
    }),
    null,
    expect.any(Function),
  );
  expect(screen.getByText('El reporte de Canela ya está publicado')).toBeOnTheScreen();
  await press('Volver al inicio');
  await at('/');
  expect(await AsyncStorage.getItem('borrador:ana')).toBeNull();
});

it('una mascota con ficha se salta el primer paso y no copia la seña secreta', async () => {
  fakeData.set({ pets: { data: [miloWithPhoto], failed: false } });
  await open('/publicar/mascota');
  await press('Milo');
  await at('/publicar/lugar');
  await moveMap(7.1, -73.1);
  await press('Usar este lugar');
  await at('/publicar/detalles');
  expect(screen.getByLabelText('Descripción')).toHaveDisplayValue('Punta de la cola blanca');
  await press('Publicar ahora');
  await at('/publicar/listo');
  const [, post] = fakePostsModule.publishPost.mock.calls[0];
  expect(post).toMatchObject({
    petId: 'milo',
    name: 'Milo',
    photo: { path: miloWithPhoto.photoPath },
  });
  expect(JSON.stringify(post)).not.toContain(milo.secretSign);
});

it('no cambia el lugar que la persona escribe mientras el teléfono busca el barrio', async () => {
  let answer = (_: string) => {};
  describeCoords.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  fakeData.set({ pets: { data: [miloWithPhoto], failed: false } });
  await open('/publicar/mascota');
  await press('Milo');
  await moveMap(7.1, -73.1);
  await write('Barrio o punto de referencia', 'Parque San Pío');
  await act(async () => answer('Cabecera, Bucaramanga'));
  expect(screen.getByLabelText('Barrio o punto de referencia')).toHaveDisplayValue(
    'Parque San Pío',
  );
});

it('si a la ficha le falta la foto, la pide en el primer paso', async () => {
  fakeData.set({ pets: { data: [milo], failed: false } });
  await open('/mascota/milo');
  await press('Se perdió, publicarlo ya');
  await at('/publicar/datos');
  expect(screen.getByLabelText('Nombre (opcional)')).toHaveDisplayValue('Milo');
});

it('al llegar al límite avisa y guarda el borrador', async () => {
  fakePostsModule.publishPost.mockRejectedValueOnce(new fakePostsModule.PostLimitError());
  fakeData.set({ pets: { data: [miloWithPhoto], failed: false } });
  await open('/publicar/mascota');
  await press('Milo');
  await moveMap(7.1, -73.1);
  await press('Usar este lugar');
  await press('Publicar ahora');
  await at('/publicar/limite');
  expect(screen.getByText('Ya publicaste 2 mascotas hoy')).toBeOnTheScreen();
  await press('Volver al inicio');
  await at('/');
  await act(async () => router.push('/publicar/mascota'));
  await press('Seguir con el reporte de Milo');
  await at('/publicar/detalles');
});

it('si falla la conexión conserva lo escrito', async () => {
  fakePostsModule.publishPost.mockRejectedValueOnce({ code: 'unavailable' });
  fakeData.set({ pets: { data: [miloWithPhoto], failed: false } });
  await open('/publicar/mascota');
  await press('Milo');
  await moveMap(7.1, -73.1);
  await press('Usar este lugar');
  await write('Descripción', 'Collar verde');
  await press('Publicar ahora');
  expect(await screen.findByText(/Tu reporte sigue guardado aquí/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Descripción')).toHaveDisplayValue('Collar verde');
});

describe('usar mi ubicación', () => {
  const openMap = async () => {
    fakeData.set({ pets: { data: [miloWithPhoto], failed: false } });
    await open('/publicar/mascota');
    await press('Milo');
    await press('Usar mi ubicación');
    expect(await screen.findByText('Lleva el mapa hasta donde estás')).toBeOnTheScreen();
    expect(askForLocation).not.toHaveBeenCalled();
    await press('Permitir ubicación');
  };

  it('explica el permiso y marca el lugar', async () => {
    await openMap();
    await waitFor(() =>
      expect(screen.getByLabelText('Barrio o punto de referencia')).toHaveDisplayValue(
        'Cañaveral, Floridablanca',
      ),
    );
    await press('Usar este lugar');
    await at('/publicar/detalles');
  });

  it('si se niega, deja marcarlo a mano', async () => {
    askForLocation.mockResolvedValueOnce(false);
    await openMap();
    expect(await screen.findByText('No sabemos dónde estás')).toBeOnTheScreen();
    await press('Marcar el lugar a mano');
    await moveMap(7.1, -73.1);
    await press('Usar este lugar');
    await at('/publicar/detalles');
  });
});

describe('una mascota ya reportada', () => {
  beforeEach(() =>
    fakeData.set({
      pets: { data: [miloWithPhoto], failed: false },
      posts: { data: [miloPost], failed: false },
    }),
  );

  it('aparece como perdida y abre su reporte sin teléfonos', async () => {
    fakeData.set({
      profile: { data: { name: 'Ana', phone: '3005550142', photoPath: null }, failed: false },
    });
    await open('/mis-mascotas');
    expect(screen.getByText('Perdido')).toBeOnTheScreen();
    await press('Ver la ficha de Milo');
    await press('Ver su reporte');
    await at('/publicacion/reporte-milo');
    expect(screen.getByText('Perdido hace 2 horas')).toBeOnTheScreen();
    expect(screen.getByText('Es asustadizo')).toBeOnTheScreen();
    expect(screen.queryByText(/300/)).toBeNull();
  });

  it('no se vuelve a publicar', async () => {
    await open('/publicar/mascota');
    await press('Milo. Ver su reporte');
    await at('/publicacion/reporte-milo');
  });
});
