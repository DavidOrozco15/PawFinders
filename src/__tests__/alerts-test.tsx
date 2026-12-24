import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { fakeAlerts, fakeNearModule, fakeSettingsModule, misuAlert } from '@/test/fake-alerts';
import { fakeAnnouncements, fireworksTip, walkEvent } from '@/test/fake-announcements';
import { fakeData, fakePostsModule, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';
import { fakeMatches, fakeMatchesModule, miloMatch } from '@/test/fake-matches';
import { fakeNotices, luisNotice } from '@/test/fake-notices';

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
jest.mock('@/lib/photos', () => ({ getPhotoUrl: jest.fn(async () => 'http://fotos/1.jpg') }));
jest.mock('@/lib/location', () => ({
  BUCARAMANGA: { latitude: 7.1193, longitude: -73.1227 },
  isLocationAllowed: jest.fn(async () => true),
  watchPosition: jest.fn(() => () => {}),
  askForLocation: jest.fn(async () => true),
  getCurrentCoords: jest.fn(async () => ({ latitude: 7.05, longitude: -73.09 })),
  describeCoords: jest.fn(async () => 'Provenza, Bucaramanga'),
}));
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));
jest.mock('@/lib/push', () => ({
  isPushAvailable: true,
  getPushPermission: jest.fn(),
  askForPush: jest.fn(),
  registerDevice: jest.fn(async () => {}),
  watchDevice: jest.fn(() => () => {}),
  forgetDevice: jest.fn(async () => {}),
  showInForeground: jest.fn(),
  watchTaps: jest.fn(() => () => {}),
}));

const push = jest.requireMock('@/lib/push');
const { isLocationAllowed } = jest.requireMock('@/lib/location');

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));
const start = async () => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app', { initialUrl: '/' });
};
const open = async (path: string) => {
  await start();
  await act(async () => router.push(path as '/'));
  await at(path);
};
const zone = {
  source: 'zona' as const,
  location: { latitude: 7.09, longitude: -73.11 },
  place: 'Provenza',
};

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  fakeNotices.reset();
  fakeAlerts.reset();
  fakeMatches.reset();
  fakeAnnouncements.reset();
  await AsyncStorage.clear();
  push.getPushPermission.mockResolvedValue('activo');
  push.watchTaps.mockImplementation(() => () => {});
  isLocationAllowed.mockResolvedValue(true);
});

describe('permiso de notificaciones', () => {
  it('se explica una sola vez al entrar y se puede dar después desde Avisos', async () => {
    push.getPushPermission.mockResolvedValue('sin-pedir');
    push.askForPush.mockImplementation(async () =>
      push.getPushPermission.mockResolvedValue('activo'),
    );
    await start();
    await at('/activar-avisos');
    expect(screen.getByText('Si alguien encuentra a la tuya')).toBeOnTheScreen();
    expect(push.askForPush).not.toHaveBeenCalled();
    await press('Ahora no');
    await at('/');

    await act(async () => router.push('/avisos'));
    await press(/Activa los avisos para enterarte/);
    await at('/activar-avisos');
    expect(push.registerDevice).not.toHaveBeenCalled();
    await press('Activar avisos');
    await at('/ajustar-avisos');
    await waitFor(() => expect(push.registerDevice).toHaveBeenCalledWith('ana'));
  });

  it('si el teléfono lo negó, lleva a los ajustes', async () => {
    push.getPushPermission.mockResolvedValue('negado');
    await open('/activar-avisos');
    expect(await screen.findByRole('button', { name: 'Abrir ajustes' })).toBeOnTheScreen();
  });

  it('al cerrar la sesión, este teléfono deja de recibir los avisos', async () => {
    await open('/ajustes');
    await press('Cerrar sesión');
    await at('/bienvenida');
    expect(push.forgetDevice).toHaveBeenCalled();
  });
});

describe('al tocar una notificación', () => {
  it('abre la pantalla que trae, también si la app estaba cerrada', async () => {
    fakeData.set({ posts: { data: [miloPost], failed: false } });
    fakeNotices.set([luisNotice]);
    push.watchTaps.mockImplementation((onTap: (path: string) => void) => {
      onTap('/publicacion/reporte-milo/avisos');
      return () => {};
    });
    await start();
    await at('/publicacion/reporte-milo/avisos');
    expect((await screen.findAllByText(/Luis/)).length).toBeGreaterThan(0);
  });

  it('sin sesión no abre nada', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    await at('/bienvenida');
    expect(push.watchTaps).not.toHaveBeenCalled();
  });
});

describe('ajustes', () => {
  it('empieza sin zona: nada se guarda hasta autorizar', async () => {
    await open('/ajustar-avisos');
    await press('Elegir la zona');
    await at('/zona-avisos');
    expect(screen.getByText(/Autorizo guardar mi última ubicación/)).toBeOnTheScreen();
    expect(fakeSettingsModule.saveAlertZone).not.toHaveBeenCalled();
    await press('Autorizar y avisarme');
    await at('/ajustar-avisos');
    expect(fakeAlerts.getSettings().zone).toEqual({
      source: 'ubicacion',
      location: { latitude: 7.05, longitude: -73.09 },
      place: '',
    });
    expect(screen.getByText(/Cerca de tu última ubicación/)).toBeOnTheScreen();
  });

  it('guarda una zona fija marcada en el mapa', async () => {
    await open('/zona-avisos');
    await press(/Una zona fija/);
    await press('Autorizar y avisarme');
    expect(screen.getByText('Falta marcar la zona en el mapa')).toBeOnTheScreen();
    await act(async () =>
      screen
        .getByLabelText('Mapa para marcar la zona de avisos')
        .props.onRegionChangeComplete({ latitude: 7.09, longitude: -73.11 }),
    );
    await press('Autorizar y avisarme');
    await waitFor(() =>
      expect(fakeAlerts.getSettings().zone).toEqual({ ...zone, place: 'Provenza, Bucaramanga' }),
    );
  });

  it('cambia especies y silencio, y siempre deja una especie', async () => {
    fakeAlerts.setSettings({ zone, zoneConsentId: 'uno' });
    await open('/ajustar-avisos');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Perros' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Otras especies' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Gatos' }));
    expect(fakeAlerts.getSettings().species).toEqual(['gato']);
    await fireEvent.press(screen.getByRole('switch', { name: /Silencio/ }));
    expect(fakeAlerts.getSettings().quiet).toBe(false);
  });

  it('al dejar de avisar, borra la zona', async () => {
    fakeAlerts.setSettings({ zone, zoneConsentId: 'uno' });
    await open('/ajustar-avisos');
    await press(/borrar la zona/);
    expect(fakeAlerts.getSettings().zone).toBeNull();
    expect(screen.getByRole('button', { name: 'Elegir la zona' })).toBeOnTheScreen();
  });
});

describe('pestaña Avisos', () => {
  it('muestra las que se perdieron cerca y las marca al abrirlas', async () => {
    fakeData.set({
      posts: { data: [{ ...miloPost, id: 'misu', name: 'Misu', ownerId: 'eva' }], failed: false },
    });
    fakeAlerts.setNear([misuAlert]);
    fakeNotices.set([luisNotice]);
    await open('/avisos');
    expect(screen.getByRole('tab', { name: 'Avisos, 2 sin leer' })).toBeOnTheScreen();
    expect(screen.getByText('Gata criolla, gris, a unos 900 m')).toBeOnTheScreen();
    await press('Mostrar: Cerca');
    expect(screen.queryByText('Luis tiene a Milo')).toBeNull();
    await press('Misu se perdió cerca de ti. Sin leer');
    await at('/publicacion/misu');
    await waitFor(() => expect(fakeNearModule.markNearAlert).toHaveBeenCalledWith('ana', 'misu'));
  });

  it('cuenta cuando una de cerca volvió a casa', async () => {
    fakeAlerts.setNear([{ ...misuAlert, homeAt: new Date() }]);
    await open('/avisos');
    expect(screen.getByText('Misu ya está en casa')).toBeOnTheScreen();
  });
});

describe('eventos, noticias y consejos', () => {
  it('Inicio muestra el más reciente y la lista, todos; al abrirlo queda leído', async () => {
    fakeAnnouncements.set([fireworksTip, walkEvent]);
    await start();
    expect(screen.getByRole('tab', { name: 'Avisos, 2 sin leer' })).toBeOnTheScreen();
    expect(screen.queryByText(walkEvent.title)).toBeNull();
    await fireEvent.press(screen.getByRole('link', { name: 'Ver los 2' }));
    await at('/anuncios');
    expect(screen.getByText('Próximos eventos')).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('link', { name: 'Evento: Caminata con mascotas. Sin leer' }),
    );
    await at('/anuncio/caminata');
    expect(screen.getByText('Parque San Pío')).toBeOnTheScreen();
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await press('Abrir enlace');
    expect(openURL).toHaveBeenCalledWith(walkEvent.link);
    await press('Volver');
    await at('/anuncios');
    expect(
      await screen.findByRole('link', { name: 'Evento: Caminata con mascotas' }),
    ).toBeOnTheScreen();
  });

  it('en Avisos tienen su filtro, y uno que terminó ya no se ve', async () => {
    fakeNotices.set([luisNotice]);
    fakeAnnouncements.set([fireworksTip, { ...walkEvent, until: new Date(Date.now() - 1000) }]);
    await open('/avisos');
    await press('Mostrar: Anuncios');
    expect(screen.queryByText(walkEvent.title)).toBeNull();
    await press(`${fireworksTip.title}. Sin leer`);
    await at('/anuncio/polvora');
    await act(async () => router.push('/anuncio/caminata'));
    expect(await screen.findByText('Este anuncio ya terminó')).toBeOnTheScreen();
  });

  it('se pueden apagar sus notificaciones', async () => {
    await open('/ajustar-avisos');
    await fireEvent.press(screen.getByRole('switch', { name: 'Eventos, noticias y consejos' }));
    expect(fakeAlerts.getSettings().announcements).toBe(false);
  });
});

describe('radio de avisos', () => {
  it('el dueño lo cambia desde el panel', async () => {
    fakeData.set({ posts: { data: [miloPost], failed: false } });
    await open('/publicacion/reporte-milo/busqueda');
    await fireEvent.press(screen.getByText('Hasta 5 km a la redonda'));
    await at('/publicacion/reporte-milo/radio');
    const slider = screen.getByLabelText('Radio de avisos, en kilómetros');
    await fireEvent(slider, 'onValueChange', 8);
    await press('Guardar zona');
    await at('/publicacion/reporte-milo/busqueda');
    expect(fakePostsModule.changeReach).toHaveBeenCalledWith('reporte-milo', 8);
    expect(screen.getByText('Hasta 8 km a la redonda')).toBeOnTheScreen();
  });
});

describe('PUB-08: encontradas parecidas', () => {
  const found = {
    ...miloPost,
    id: 'encontrado',
    ownerId: 'eva',
    status: 'encontrada' as const,
    name: '',
    sex: null,
  };
  beforeEach(() => {
    fakeData.set({ posts: { data: [miloPost, found], failed: false } });
    fakeMatches.set([miloMatch]);
  });

  it('avisa al dueño, que la mira y abre la publicación', async () => {
    await open('/avisos');
    expect(screen.getByRole('tab', { name: 'Avisos, 1 sin leer' })).toBeOnTheScreen();
    expect(screen.getByText('Encontraron: gato criollo, amarillo, a 1,2 km')).toBeOnTheScreen();
    await press('¿Será Milo?. Sin leer');
    await at('/publicacion/reporte-milo/coincidencias');
    await waitFor(() => expect(fakeMatchesModule.markMatch).toHaveBeenCalledTimes(1));
    expect(screen.getByText('Color parecido')).toBeOnTheScreen();
    // La encontrada no dice el sexo.
    expect(screen.queryByText(/sexo/)).toBeNull();
    await press('Puede ser');
    await at('/publicacion/encontrado');
    expect(screen.getByRole('button', { name: 'Es mi mascota' })).toBeOnTheScreen();
  });

  it('si dice que no es, deja de contar y lo puede deshacer', async () => {
    await open('/publicacion/reporte-milo/busqueda');
    await fireEvent.press(screen.getByText('1 encontrada parecida'));
    await at('/publicacion/reporte-milo/coincidencias');
    await press('No es él');
    expect(await screen.findByText('No quedan por revisar')).toBeOnTheScreen();
    expect(screen.getByText('Dijiste que no son')).toBeOnTheScreen();
    await press('Volver');
    await at('/publicacion/reporte-milo/busqueda');
    expect(screen.getByText('Ninguna por ahora. Te avisamos si aparece')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Encontradas parecidas'));
    await press('Me equivoqué, puede ser');
    expect(await screen.findByText('¿Alguna es Milo?')).toBeOnTheScreen();
  });

  it('aparece al terminar de publicar la perdida', async () => {
    await start();
    await act(async () => router.push('/publicar/listo?id=reporte-milo'));
    await press('Ver 1 encontrada parecida');
    await at('/publicacion/reporte-milo/coincidencias');
  });

  it('otra persona no ve las coincidencias de un reporte ajeno', async () => {
    fakeData.set({ posts: { data: [{ ...miloPost, ownerId: 'eva' }], failed: false } });
    await start();
    await act(async () => router.push('/publicacion/reporte-milo/coincidencias'));
    await at('/publicacion/reporte-milo');
  });
});
