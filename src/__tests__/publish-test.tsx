import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { discardPending } from '@/lib/outbox';
import { clearDraft } from '@/lib/post-draft';
import { fakeData, fakePostsModule, milo, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';
import { network } from '@/test/fake-network';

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
  openPicker: jest.fn(async () => ({ uris: ['file:///original.heic'] })),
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
const miloWithPhoto = {
  ...milo,
  photoPath: 'users/ana/pets/milo/1.jpg',
  morePhotos: ['users/ana/pets/milo/2.jpg'],
};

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
  network.reset();
  await discardPending('ana', 'reporte-nuevo');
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
      photos: [{ path: null, uri: 'file:///lista.jpg' }],
      location: { latitude: 7.1, longitude: -73.1 },
      place: 'Cañaveral, Floridablanca',
      description: 'Collar verde',
      behavior: 'mansa',
    }),
    [],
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
    photos: [{ path: miloWithPhoto.photoPath }, { path: miloWithPhoto.morePhotos[0] }],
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

describe('sin internet', () => {
  const publishMilo = async () => {
    fakeData.set({ pets: { data: [miloWithPhoto], failed: false } });
    await open('/publicar/mascota');
    await press('Milo');
    await moveMap(7.1, -73.1);
    await press('Usar este lugar');
    await write('Descripción', 'Collar verde');
    await press('Publicar ahora');
    await at('/publicar/pendiente');
    expect(await screen.findByText('Guardamos tu reporte en el teléfono')).toBeOnTheScreen();
  };
  const reconnect = () =>
    act(async () => {
      network.offline = false;
      network.reconnect();
    });

  it('guarda el reporte y lo envía una sola vez al volver', async () => {
    network.offline = true;
    await publishMilo();
    expect(fakePostsModule.publishPost).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem('pendientes:ana')).toContain('Collar verde');
    expect(await AsyncStorage.getItem('borrador:ana')).toBeNull();

    await reconnect();
    await at('/publicar/listo');
    await reconnect();
    expect(fakePostsModule.publishPost).toHaveBeenCalledTimes(1);
    expect(fakePostsModule.publishPost.mock.calls[0][1]).toMatchObject({
      id: 'reporte-nuevo',
      petId: 'milo',
      description: 'Collar verde',
    });
    expect(await AsyncStorage.getItem('pendientes:ana')).toBeNull();
  });

  it('también lo guarda si hay red, pero el servidor no responde', async () => {
    // Falla al publicar y también en el primer reintento.
    fakePostsModule.publishPost
      .mockRejectedValueOnce({ code: 'unavailable' })
      .mockRejectedValueOnce({ code: 'unavailable' });
    await publishMilo();
    expect(await AsyncStorage.getItem('pendientes:ana')).toContain('Collar verde');
  });

  it('lo envía al abrir la app otra vez', async () => {
    network.offline = true;
    await publishMilo();
    await screen.unmount();
    network.offline = false;
    await open('/mis-publicaciones');
    await waitFor(() => expect(fakePostsModule.publishPost).toHaveBeenCalledTimes(1));
  });

  it('aparece por enviar y no deja empezar otro de la misma mascota', async () => {
    network.offline = true;
    await publishMilo();
    await press('Volver al inicio');
    await act(async () => router.push('/mis-publicaciones'));
    expect(screen.getByText('Por enviar')).toBeOnTheScreen();
    await press('Publicar mascota perdida');
    await press('Milo. Ver su reporte');
    await at('/publicar/pendiente');
  });

  it('se puede corregir o eliminar antes de enviarlo', async () => {
    network.offline = true;
    await publishMilo();
    await press('Corregir');
    await at('/publicar/detalles');
    expect(screen.getByLabelText('Descripción')).toHaveDisplayValue('Collar verde');
    expect(await AsyncStorage.getItem('pendientes:ana')).toBeNull();
    await press('Publicar ahora');
    await at('/publicar/pendiente');
    await press('Eliminar');
    await press('Sí, eliminar');
    await at('/');
    await reconnect();
    expect(fakePostsModule.publishPost).not.toHaveBeenCalled();
  });

  it('si ya van 2 ese día, no insiste y lo conserva', async () => {
    network.offline = true;
    await publishMilo();
    fakePostsModule.publishPost.mockRejectedValueOnce(new fakePostsModule.PostLimitError());
    await reconnect();
    expect(await screen.findByText('Ya publicaste 2 mascotas hoy')).toBeOnTheScreen();
    await reconnect();
    expect(fakePostsModule.publishPost).toHaveBeenCalledTimes(1);
    await press('Intentar ahora');
    await at('/publicar/listo');
  });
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
      profile: {
        data: { name: 'Ana', phone: '3005550142', birthDate: '1990-08-25', photoPath: null },
        failed: false,
      },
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

  it('con varias fotos, se pasan con el dedo y se abren en grande', async () => {
    const morePhotos = ['posts/ana/reporte-milo/2.jpg', 'posts/ana/reporte-milo/3.jpg'];
    fakeData.set({ posts: { data: [{ ...miloPost, morePhotos }], failed: false } });
    await open('/publicacion/reporte-milo');
    expect(screen.getByText('1 de 3')).toBeOnTheScreen();
    await press('Foto 2 de 3 de Milo. Verla en grande');
    expect(screen.getByText('2 de 3')).toBeOnTheScreen();
    await press('Cerrar las fotos');
    expect(screen.queryByText('2 de 3')).toBeNull();
  });

  it('no se vuelve a publicar', async () => {
    await open('/publicar/mascota');
    await press('Milo. Ver su reporte');
    await at('/publicacion/reporte-milo');
  });
});
