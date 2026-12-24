import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { setMapFilters } from '@/lib/map-filters';
import { defaultFilters } from '@/lib/nearby';
import { discardPending } from '@/lib/outbox';
import { clearFoundDraft } from '@/lib/post-draft';
import { fakeClaims, fakeClaimsModule, lauraClaim } from '@/test/fake-claims';
import { fakeData, fakePostsModule, milo, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';
import { makeContact } from '@/test/fake-notices';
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
const write = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const open = async (path: string) => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app', { initialUrl: '/' });
  await act(async () => router.push(path as '/'));
};
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));

const here = { latitude: 7.12, longitude: -73.11 };
const SIGN = 'Oreja izquierda doblada';
/** Perdida por otra persona, a unos 400 metros de donde Ana encontró una. */
const toby = {
  ...miloPost,
  id: 'toby',
  name: 'Toby',
  ownerId: 'julian',
  species: 'perro' as const,
  color: 'Café',
  location: { ...here, latitude: 7.1236 },
};
/** La que encontró Ana. */
const mine = {
  ...miloPost,
  id: 'encontrada-ana',
  petId: null,
  status: 'encontrada' as const,
  name: '',
  species: 'perro' as const,
  sex: 'hembra' as const,
};
/** La que cuida Julián. */
const theirs = { ...mine, id: 'encontrada-julian', ownerId: 'julian' };

const fillForm = async () => {
  await press('Agregar foto');
  await press('Elegir de la galería');
  await fireEvent.press(await screen.findByRole('button', { name: 'Especie: Perro' }));
  await write('Color', 'Café con blanco');
  await press('Marcar dónde la encontré');
  await act(async () =>
    screen.getByLabelText(/^Mapa para marcar/).props.onRegionChangeComplete(here),
  );
  await press('Usar este lugar');
  await write('Seña secreta', ` ${SIGN} `);
};

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  fakeClaims.reset();
  network.reset();
  setMapFilters(defaultFilters);
  await discardPending('ana', 'reporte-nuevo');
  clearFoundDraft('ana');
  await AsyncStorage.clear();
  fakeData.set({
    profile: {
      data: { name: 'Ana', phone: '3005550142', birthDate: '1990-08-25', photoPath: null },
      failed: false,
    },
    posts: { data: [toby, mine, theirs], failed: false },
  });
  fakeData.setSecretSign(mine.id, SIGN);
});

describe('publicar una encontrada', () => {
  it('muestra las parecidas antes de publicarla', async () => {
    await open('/publicar');
    await press('Está conmigo');
    await at('/publicar/encontrada');
    await press('Buscar parecidas');
    expect(
      screen.getByText('Para seguir falta la foto, la especie, el lugar y la seña secreta.'),
    ).toBeOnTheScreen();
    await fillForm();
    await press('Buscar parecidas');
    await at('/publicar/parecidas');
    expect(screen.getByText('¿Es alguna de estas?')).toBeOnTheScreen();
    expect(screen.getByText('Café, a 400 m')).toBeOnTheScreen();
    expect(fakePostsModule.publishPost).not.toHaveBeenCalled();

    await press('No es ninguna, publicarla');
    await at('/publicar/listo');
    expect(fakePostsModule.publishPost.mock.calls[0][1]).toMatchObject({
      name: '',
      petId: null,
      secretSign: SIGN,
      location: here,
    });
    expect(screen.getByText('Gracias por cuidarla')).toBeOnTheScreen();
    // Aunque los filtros la escondan, se ve en verde y sin juntarse con otras.
    setMapFilters({ species: 'gato', status: 'perdida', km: 1 });
    await press('Ver en el mapa');
    await at('/mapa');
    expect(screen.getAllByText('Mascota encontrada').length).toBeGreaterThan(0);
    await press('Ver mi reporte');
    await at('/publicacion/reporte-nuevo');
    expect(screen.getByText('Mascota encontrada')).toBeOnTheScreen();
  });

  it('marca un lugar que la persona escribe y elige de la lista', async () => {
    const feature = {
      properties: { osm_type: 'W', osm_id: 1, name: 'Parque San Pío', city: 'Bucaramanga' },
      geometry: { coordinates: [-73.111, 7.117] },
    };
    const search = jest.spyOn(global, 'fetch');
    search.mockResolvedValueOnce({ ok: false, status: 503 } as Response);
    search.mockResolvedValue({ ok: true, json: async () => ({ features: [feature] }) } as Response);
    await open('/publicar/encontrada');
    await press('Marcar dónde la encontré');
    await write('Buscar un lugar', 'San');
    await fireEvent.press(await screen.findByRole('button', { name: 'Intentar otra vez' }));
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Parque San Pío. Bucaramanga' }),
    );
    const nameField = screen.getByLabelText('Barrio o punto de referencia');
    expect(nameField).toHaveDisplayValue('Parque San Pío');
    const map = screen.getByLabelText(/^Mapa para marcar/);

    // Un ajuste pequeño conserva el nombre. Uno grande ya es otro lugar.
    await act(async () =>
      map.props.onRegionChangeComplete({ latitude: 7.1175, longitude: -73.111 }),
    );
    expect(nameField).toHaveDisplayValue('Parque San Pío');
    await press('Usar este lugar');
    expect(screen.getByText('Parque San Pío')).toBeOnTheScreen();
    await press('Cambiar dónde la encontré');
    await write('Buscar un lugar', 'San Pío');
    await fireEvent.press(await screen.findByRole('button', { name: /^Parque San Pío/ }));
    await act(async () =>
      screen
        .getByLabelText(/^Mapa para marcar/)
        .props.onRegionChangeComplete({ latitude: 7.2, longitude: -73.2 }),
    );
    expect(screen.getByLabelText('Barrio o punto de referencia')).toHaveDisplayValue(
      'Cañaveral, Floridablanca',
    );
    search.mockRestore();
  });

  it('una parecida lleva a su reporte y conserva lo escrito', async () => {
    await open('/publicar/encontrada');
    await fillForm();
    await press('Buscar parecidas');
    await press('Ver el reporte de Toby');
    await at('/publicacion/toby');
    expect(screen.getByRole('button', { name: 'Está conmigo' })).toBeOnTheScreen();
    await act(async () => router.back());
    await act(async () => router.back());
    expect(screen.getByLabelText('Color')).toHaveDisplayValue('Café con blanco');
  });

  it('sin parecidas ni internet, la deja por enviar', async () => {
    fakeData.set({ posts: { data: [], failed: false } });
    await open('/publicar/encontrada');
    await fillForm();
    await press('Buscar parecidas');
    expect(await screen.findByText('Ninguna se parece')).toBeOnTheScreen();
    network.setOffline(true);
    await press('Publicarla');
    await at('/publicar/pendiente');
    expect(fakePostsModule.publishPost).not.toHaveBeenCalled();
    await press('Corregir');
    await at('/publicar/encontrada');
    expect(screen.getByLabelText('Seña secreta')).toHaveDisplayValue(` ${SIGN} `);
  });

  it('al llegar al límite del día conserva lo escrito', async () => {
    fakePostsModule.publishPost.mockRejectedValueOnce(new fakePostsModule.PostLimitError());
    await open('/publicar/encontrada');
    await fillForm();
    await press('Buscar parecidas');
    await press('No es ninguna, publicarla');
    await at('/publicar/limite');
    await act(async () => router.back());
    expect(screen.getByText('¿Es alguna de estas?')).toBeOnTheScreen();
  });
});

describe('quien la cuida', () => {
  it('es la única persona que ve la seña secreta', async () => {
    await open('/publicacion/encontrada-ana');
    expect(screen.getByText(new RegExp(SIGN))).toBeOnTheScreen();
    await act(async () => router.push('/publicacion/encontrada-julian'));
    await at('/publicacion/encontrada-julian');
    expect(screen.getByText(/pide una seña para entregarla/)).toBeOnTheScreen();
    expect(screen.queryByText(/Tu seña secreta/)).toBeNull();
  });

  it('compara la respuesta, la acepta y ve el teléfono solo entonces', async () => {
    fakeClaims.set([lauraClaim]);
    fakeClaims.setPhone(lauraClaim.id, '3005550143');
    await open('/avisos');
    expect(screen.getByRole('tab', { name: 'Avisos, 1 sin leer' })).toBeOnTheScreen();
    await press('Laura dice que es su mascota. Sin leer');
    await at('/publicacion/encontrada-ana/reclamos');
    expect(screen.getByText('Tiene una oreja doblada')).toBeOnTheScreen();
    expect(screen.getByText(SIGN)).toBeOnTheScreen();
    expect(fakeClaimsModule.markClaim).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Llamar a Laura' })).toBeNull();

    await press('Sí coincide');
    expect(screen.getByRole('button', { name: 'Llamar a Laura' })).toBeOnTheScreen();
    await press('Ya está con su familia');
    await at('/publicacion/encontrada-ana/cerrar');
    await press('Sí, ya la entregué');
    await at('/publicacion/encontrada-ana/reencuentro');
    expect(fakePostsModule.closePost).toHaveBeenCalledWith('encontrada-ana', 'familia');
  });

  it('rechaza una seña equivocada y puede cambiar la respuesta', async () => {
    fakeClaims.set([lauraClaim]);
    await open('/publicacion/encontrada-ana/reclamos');
    await press('No coincide');
    expect(screen.getByText(/no puede volver a intentarlo/)).toBeOnTheScreen();
    await press('Cambiar a “Sí coincide”');
    expect(fakeClaims.get()[0].answer).toBe('aceptado');
  });

  it('comparte su número si quien reclama no dejó el suyo', async () => {
    fakeClaims.set([{ ...lauraClaim, answer: 'aceptado', answeredAt: new Date() }]);
    await open('/publicacion/encontrada-ana/reclamos');
    await press('Compartir mi número');
    await press('Compartir con Laura');
    await waitFor(() => expect(fakeClaims.get()[0].keeperContact?.phone).toBe('3005550142'));
    await press('Dejar de compartir mi número');
    expect(fakeClaims.get()[0].keeperContact).toBeNull();
  });

  it('edita la seña secreta', async () => {
    await open('/publicacion/encontrada-ana/editar');
    await write('Seña secreta', 'Cicatriz en la pata');
    await press('Guardar cambios');
    await waitFor(() => expect(fakePostsModule.updatePost).toHaveBeenCalled());
    expect(fakePostsModule.updatePost.mock.calls[0]).toHaveLength(4);
    expect(fakePostsModule.updatePost.mock.calls[0].at(3)).toBe('Cicatriz en la pata');
  });
});

describe('quien la reclama', () => {
  const mySent = {
    ...lauraClaim,
    id: 'encontrada-julian_ana',
    postId: theirs.id,
    keeperId: 'julian',
    claimantId: 'ana',
    claimantName: 'Ana',
  };

  it('cuenta su seña, con el teléfono solo si marca la casilla', async () => {
    fakeData.set({ pets: { data: [{ ...milo, species: 'perro' }], failed: false } });
    await open('/publicacion/encontrada-julian');
    await press('Es mi mascota');
    await at('/publicacion/encontrada-julian/reclamar');
    await press('Enviar');
    expect(screen.getByText('Escribe la seña')).toBeOnTheScreen();
    await press('Usar la seña de Milo');
    await fireEvent.press(screen.getByRole('checkbox'));
    await press('Enviar');
    await at('/reclamo/encontrada-julian_ana');
    expect(fakeClaimsModule.sendClaim).toHaveBeenCalledWith(
      'ana',
      theirs,
      {
        claimantName: 'Ana',
        sign: 'Lunar en la pata',
        photo: { path: null, uri: null },
        contact: {
          phone: '3005550142',
          text: expect.stringMatching(
            /^Autorizo compartir mi teléfono con quien cuida a la mascota\nSolo lo ve si acepta tu reclamo: /,
          ),
        },
      },
      expect.any(Function),
    );
    expect(screen.getByText('Estamos comprobando que es tuya')).toBeOnTheScreen();
  });

  it('no envía un teléfono escrito en la seña', async () => {
    await open('/publicacion/encontrada-julian/reclamar');
    await write('Una seña que no se ve en la foto', 'Llámame al 300 555 0142');
    await press('Enviar');
    expect(screen.getByText(/Quita el teléfono de aquí/)).toBeOnTheScreen();
    expect(fakeClaimsModule.sendClaim).not.toHaveBeenCalled();
  });

  it('no reclama la suya, ni dos veces, ni más de 5 al día', async () => {
    await open('/publicacion/encontrada-ana/reclamar');
    await at('/publicacion/encontrada-ana');
    fakeClaimsModule.isClaimLimitReached.mockResolvedValue(true);
    await act(async () => router.push('/publicacion/encontrada-julian/reclamar'));
    expect(await screen.findByText('Ya enviaste 5 reclamos hoy')).toBeOnTheScreen();
    await act(async () => fakeClaims.set([mySent]));
    await at('/reclamo/encontrada-julian_ana');
  });

  it('ve el número de quien la cuida cuando acepta', async () => {
    fakeClaims.set([mySent]);
    await open('/avisos');
    await act(async () =>
      fakeClaims.change(mySent.id, {
        answer: 'aceptado',
        answeredAt: new Date(),
        keeperName: 'Julián',
        keeperContact: makeContact('3005550178'),
      }),
    );
    await press('Julián compartió su número. Sin leer');
    await at('/reclamo/encontrada-julian_ana');
    expect(screen.getByText('300 555 0178')).toBeOnTheScreen();
    expect(screen.getByText(/queden en un lugar público/)).toBeOnTheScreen();
  });

  it('retira su reclamo, salvo que lo hayan rechazado', async () => {
    fakeClaims.set([{ ...mySent, answer: 'rechazado', answeredAt: new Date() }]);
    await open('/reclamo/encontrada-julian_ana');
    expect(screen.getByText('Tu seña no coincidió')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Retirar mi reclamo' })).toBeNull();
    await act(async () => fakeClaims.set([mySent]));
    await press('Retirar mi reclamo');
    await press('Sí, eliminar');
    await at('/avisos');
    expect(fakeClaims.get()).toEqual([]);
  });
});
