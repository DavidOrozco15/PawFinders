import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { fakeData, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';
import { fakeNotices, luisNotice } from '@/test/fake-notices';
import { fakeSightings, fakeSightingsModule, miloSighting } from '@/test/fake-sightings';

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
  watchPosition: jest.fn(() => () => {}),
  askForLocation: jest.fn(async () => true),
  getCurrentCoords: jest.fn(async () => ({ latitude: 7.05, longitude: -73.09 })),
  describeCoords: jest.fn(async () => 'Cañaveral, Floridablanca'),
}));
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const follow = (name: string | RegExp) => fireEvent.press(screen.getByRole('link', { name }));
const write = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const open = async (path: string) => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app', { initialUrl: '/' });
  await act(async () => router.push(path as '/'));
};
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));

const canela = {
  ...miloPost,
  id: 'canela',
  name: 'Canela',
  sex: 'hembra',
  ownerId: 'julian',
} as const;
const PANEL = '/publicacion/reporte-milo/busqueda';
const TRAIL = '/publicacion/reporte-milo/recorrido';
const PASOS = '/publicacion/reporte-milo/pasos';

const markPlace = async () => {
  await act(async () =>
    screen
      .getByLabelText('Mapa para marcar dónde la viste')
      .props.onRegionChangeComplete({ latitude: 7.2, longitude: -73.2 }),
  );
};

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  fakeNotices.reset();
  fakeSightings.reset();
  await AsyncStorage.clear();
  fakeData.set({ posts: { data: [miloPost, canela], failed: false } });
});

describe('quien vio a la mascota', () => {
  it('envía el lugar, la hora y la dirección', async () => {
    await open('/publicacion/canela');
    await press('La vi');
    await at('/publicacion/canela/vi');
    await markPlace();
    await press('¿Cuándo?: Hace 1 hora');
    await press('¿Hacia dónde iba?: Al sur');
    await write('Nota (opcional)', ' Iba rápido ');
    await press('Enviar pista');
    await at('/pista/pista-nueva');
    const [uid, post, content] = fakeSightingsModule.sendSighting.mock.calls[0];
    expect([uid, post.id]).toEqual(['ana', 'canela']);
    expect(content).toMatchObject({
      id: 'pista-nueva',
      location: { latitude: 7.2, longitude: -73.2 },
      place: 'Cañaveral, Floridablanca',
      direction: 'sur',
      note: 'Iba rápido',
      photo: { path: null, uri: null },
    });
    const minutesAgo = (Date.now() - content.seenAt.getTime()) / 60_000;
    expect(minutesAgo).toBeCloseTo(60, 0);
    expect(screen.getByText('Tu pista ya está en su recorrido')).toBeOnTheScreen();
  });

  it('puede agregar una foto y la ve en su pista', async () => {
    await open('/publicacion/canela/vi');
    await markPlace();
    await press('Agregar foto');
    await press('Elegir de la galería');
    expect(await screen.findByRole('button', { name: 'Cambiar foto' })).toBeOnTheScreen();
    await press('Enviar pista');
    await at('/pista/pista-nueva');
    expect(fakeSightingsModule.sendSighting.mock.calls[0][2]).toMatchObject({
      photo: { path: null, uri: 'file:///lista.jpg' },
    });
    expect(
      screen.getByRole('button', { name: 'Foto de tu pista. Verla en grande' }),
    ).toBeOnTheScreen();
  });

  it('pide el lugar y rechaza un teléfono en la nota', async () => {
    await open('/publicacion/canela/vi');
    await press('Enviar pista');
    expect(screen.getByText('Falta marcar en el mapa dónde la viste')).toBeOnTheScreen();
    await markPlace();
    await write('Nota (opcional)', 'Llámame al 300 555 0142');
    await press('Enviar pista');
    expect(screen.getByText('Revisa los campos marcados en rojo')).toBeOnTheScreen();
    expect(fakeSightingsModule.sendSighting).not.toHaveBeenCalled();
  });

  it('si falla el envío, conserva lo escrito y repite la misma pista', async () => {
    fakeSightingsModule.sendSighting.mockRejectedValueOnce({ code: 'unavailable' });
    await open('/publicacion/canela/vi');
    await markPlace();
    await write('Nota (opcional)', 'Iba rápido');
    await press('Enviar pista');
    expect(await screen.findByText(/No pudimos guardar/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Nota (opcional)')).toHaveDisplayValue('Iba rápido');
    await press('Enviar pista');
    await at('/pista/pista-nueva');
    const ids = fakeSightingsModule.sendSighting.mock.calls.map(([, , { id }]) => id);
    expect(ids).toEqual(['pista-nueva', 'pista-nueva']);
  });

  it('avisa si ya envió las pistas del día', async () => {
    fakeSightingsModule.isSightingLimitReached.mockResolvedValue(true);
    await open('/publicacion/canela/vi');
    expect(await screen.findByText('Ya enviaste 10 pistas hoy')).toBeOnTheScreen();
  });

  it('no se envían pistas de la mascota propia ni de una que ya está en casa', async () => {
    await open('/publicacion/reporte-milo/vi');
    await at('/publicacion/reporte-milo');
    fakeData.set({ posts: { data: [{ ...canela, status: 'en-casa' }], failed: false } });
    await act(async () => router.push('/publicacion/canela/vi'));
    await at('/publicacion/canela');
  });

  it('ve su pista en Avisos y la puede eliminar', async () => {
    fakeSightings.set([
      { ...miloSighting, postId: 'canela', petName: 'Canela', ownerId: 'julian', spotterId: 'ana' },
    ]);
    await open('/avisos');
    await fireEvent.press(await screen.findByText('Enviaste una pista de Canela'));
    await at('/pista/pista-uno');
    await press('Eliminar esta pista');
    await press('Sí, eliminar');
    await at('/avisos');
    expect(fakeSightingsModule.deleteSighting).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'pista-uno' }),
    );
  });
});

describe('el dueño que busca', () => {
  const older = {
    ...miloSighting,
    id: 'pista-vieja',
    place: 'Calle 48',
    seenAt: new Date(Date.now() - 90 * 60_000),
    direction: null,
    openedAt: new Date(),
  };

  it('el panel resume los avisos, las pistas y los primeros pasos', async () => {
    fakeNotices.set([luisNotice]);
    fakeSightings.set([miloSighting, older]);
    await open(PANEL);
    expect(screen.getByText('Buscas a Milo')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: '1 aviso nuevo' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Recorrido: 2 pistas, 1 nueva' })).toBeOnTheScreen();
    expect(screen.getByText('1 de 8 listos')).toBeOnTheScreen();
  });

  it('ve las pistas en orden, de la más nueva a donde se perdió, y quedan vistas', async () => {
    fakeSightings.set([older, miloSighting]);
    await open(TRAIL);
    const rows = screen
      .getAllByRole('button', { name: /San Pío|Calle 48|Provenza/ })
      .map(({ props }) => props.accessibilityLabel.split(',')[0]);
    expect(rows).toEqual(['Parque San Pío', 'Calle 48', 'Provenza']);
    expect(screen.getByText('Iba hacia el sur')).toBeOnTheScreen();
    expect(fakeSightingsModule.markSighting.mock.calls).toEqual([['pista-uno']]);
    // Sigue marcada como nueva mientras la mira.
    expect(screen.getAllByText('Nueva')).toHaveLength(1);
  });

  it('una pista que llega con el recorrido abierto aparece sola', async () => {
    await open(TRAIL);
    expect(screen.getByText('Todavía no hay pistas')).toBeOnTheScreen();
    await act(async () => fakeSightings.set([miloSighting]));
    expect(screen.getByText('Iba hacia el sur')).toBeOnTheScreen();
  });

  it('ve la foto de una pista en el recorrido', async () => {
    const photoPath = 'sightings/ana/luis/pista-uno/1.jpg';
    fakeSightings.set([{ ...miloSighting, photoPath }, older]);
    await open(TRAIL);
    expect(screen.getAllByRole('button', { name: /^Foto de la pista/ })).toHaveLength(1);
  });

  it('quita una pista que no le sirve', async () => {
    fakeSightings.set([miloSighting]);
    await open(TRAIL);
    await press(/^Parque San Pío/);
    await press('Quitar esta pista');
    await press('Sí, eliminar');
    expect(fakeSightings.get()).toEqual([]);
    expect(screen.getByText('Todavía no hay pistas')).toBeOnTheScreen();
  });

  it('sin conexión no dice que no hay pistas', async () => {
    fakeSightings.fail();
    await open(TRAIL);
    expect(screen.getByText('No pudimos traer tus datos')).toBeOnTheScreen();
    expect(screen.queryByText('Todavía no hay pistas')).toBeNull();
  });

  it('marca los primeros pasos y quedan guardados', async () => {
    await open(PANEL);
    await follow(/Primeros pasos/);
    await at('/publicacion/reporte-milo/pasos');
    expect(screen.getByText('1 de 8')).toBeOnTheScreen();
    const step = () => screen.getByRole('checkbox', { name: /Pide revisar garajes/ });
    await fireEvent.press(step());
    expect(step()).toBeChecked();
    expect(screen.getByText('2 de 8')).toBeOnTheScreen();
    await act(async () => router.back());
    expect(screen.getByText('2 de 8 listos')).toBeOnTheScreen();
  });

  it('la guía cambia al decir cómo vive el gato, y lo recuerda', async () => {
    await open(PASOS);
    expect(screen.getByText('Guía para gatos asustadizos')).toBeOnTheScreen();
    expect(screen.getByText(/a 50 metros o menos/)).toBeOnTheScreen();
    await press('¿Cómo vive?: Vive adentro');
    expect(screen.getByText(/a menos de 40 metros/)).toBeOnTheScreen();
    await press('¿Cómo vive?: Sale a la calle');
    expect(screen.getByText(/a menos de 300 metros/)).toBeOnTheScreen();
    expect(JSON.parse((await AsyncStorage.getItem('vida-del-gato:ana'))!)).toEqual({
      'reporte-milo': 'sale',
    });
    await press('¿Cómo vive?: Sale a la calle');
    expect(screen.getByText(/a 50 metros o menos/)).toBeOnTheScreen();
  });

  it('al corregir la especie cambia la guía y conserva los pasos que siguen valiendo', async () => {
    // Otro reporte: los pasos marcados en las demás pruebas siguen en memoria.
    const cat = { ...miloPost, id: 'reporte-dos' };
    fakeData.set({ posts: { data: [cat], failed: false } });
    await open('/publicacion/reporte-dos/pasos');
    await fireEvent.press(screen.getByRole('checkbox', { name: /Pide revisar garajes/ }));
    await fireEvent.press(screen.getByRole('checkbox', { name: /Vuelve de noche/ }));
    expect(screen.getByText('3 de 8')).toBeOnTheScreen();
    const dog = { ...cat, species: 'perro' as const, behavior: null };
    await act(async () => fakeData.set({ posts: { data: [dog], failed: false } }));
    expect(screen.getByText('Guía para perros')).toBeOnTheScreen();
    expect(screen.queryByText('¿Cómo vive?')).toBeNull();
    // La de la noche no está en esta guía, así que no cuenta.
    expect(screen.getByText('2 de 6')).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: /Avisa en tu cuadra/ })).toBeChecked();
    await follow(/Se asusta con facilidad/);
    await at('/publicacion/reporte-dos/editar');
  });

  it('recibe la pista en Avisos y desde ahí abre el recorrido', async () => {
    fakeSightings.set([miloSighting]);
    await open('/avisos');
    await fireEvent.press(await screen.findByText('Alguien vio a Milo'));
    await at(TRAIL);
  });

  it('nadie más abre el panel, el recorrido ni los pasos', async () => {
    await open('/publicacion/canela/busqueda');
    await at('/publicacion/canela');
    for (const page of ['recorrido', 'pasos']) {
      await act(async () => router.push(`/publicacion/canela/${page}` as '/'));
      await at('/publicacion/canela');
    }
  });
});
