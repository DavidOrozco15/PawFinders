import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import type { Notice } from '@/lib/notices';
import { fakeBlocks, fakeReportsModule } from '@/test/fake-blocks';
import { fakeData, milo, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';
import { fakeNotices, fakeNoticesModule, luisNotice, makeContact } from '@/test/fake-notices';
import { fakeProofsModule } from '@/test/fake-proofs';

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
jest.mock('@/lib/proofs', () => jest.requireActual('@/test/fake-proofs').fakeProofsModule);
jest.mock('@/lib/reports', () => ({
  ...jest.requireActual('@/lib/reports'),
  ...jest.requireActual('@/test/fake-blocks').fakeReportsModule,
}));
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

const { isLocationAllowed } = jest.requireMock('@/lib/location');
const { openPicker } = jest.requireMock('@/lib/photos');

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

const toby = { ...miloPost, id: 'toby', name: 'Toby', ownerId: 'julian' };
const CHECKBOX = /Autorizo compartir mi teléfono con el dueño de Toby/;
const checkbox = () => screen.getByRole('checkbox', { name: CHECKBOX });
/** Aviso que Ana le envió al dueño de Toby. */
const sent: Notice = {
  ...luisNotice,
  id: 'toby_ana',
  postId: 'toby',
  petName: 'Toby',
  ownerId: 'julian',
  finderId: 'ana',
  finderName: 'Ana',
};
const setPhone = (phone: string) =>
  fakeData.set({
    profile: {
      data: { name: 'Ana', phone, birthDate: '1990-08-25', photoPath: null },
      failed: false,
    },
  });

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  fakeNotices.reset();
  fakeBlocks.reset();
  await AsyncStorage.clear();
  isLocationAllowed.mockResolvedValue(true);
  setPhone('3005550142');
  fakeData.set({ posts: { data: [miloPost, toby], failed: false } });
});

describe('quien encuentra la mascota', () => {
  it('avisa sin compartir su teléfono: la casilla empieza sin marcar', async () => {
    await open('/publicacion/toby');
    await press('Está conmigo');
    await at('/publicacion/toby/encontre');
    expect(checkbox()).not.toBeChecked();
    expect(screen.getByLabelText('Tu teléfono (opcional)')).toHaveDisplayValue('');
    expect(await screen.findByText('Cañaveral, Floridablanca')).toBeOnTheScreen();
    await write('Nota corta', ' Está bien ');
    await press('Enviar aviso');
    await at('/aviso/toby_ana');
    expect(fakeNoticesModule.sendNotice).toHaveBeenCalledWith(
      'ana',
      toby,
      {
        finderName: 'Ana',
        photo: { path: null, uri: null },
        location: { latitude: 7.05, longitude: -73.09 },
        place: 'Cañaveral, Floridablanca',
        note: 'Está bien',
        contact: null,
      },
      expect.any(Function),
    );
    expect(screen.getByText('Avisamos al dueño de Toby')).toBeOnTheScreen();
    expect(screen.getByText('El dueño aún no lo ha abierto')).toBeOnTheScreen();
  });

  it('al marcar la casilla trae el teléfono del perfil y guarda el texto aceptado', async () => {
    await open('/publicacion/toby/encontre');
    await fireEvent.press(checkbox());
    expect(screen.getByLabelText('Tu teléfono (opcional)')).toHaveDisplayValue('300 555 0142');
    await press('Enviar aviso');
    await at('/aviso/toby_ana');
    expect(fakeNoticesModule.sendNotice.mock.calls[0][2].contact).toEqual({
      phone: '3005550142',
      text: expect.stringMatching(
        /^Autorizo compartir mi teléfono con el dueño de Toby\nSolo lo ve esa persona: /,
      ),
    });
  });

  it('no envía un teléfono sin permiso ni escrito en la nota', async () => {
    await open('/publicacion/toby/encontre');
    await write('Tu teléfono (opcional)', '300 555 0142');
    await press('Enviar aviso');
    expect(screen.getByText(/Marca la casilla para compartirlo/)).toBeOnTheScreen();
    await write('Tu teléfono (opcional)', '');
    await write('Nota corta', 'Llámame al 300 555 0142');
    await press('Enviar aviso');
    expect(screen.getByText(/Quita el teléfono de aquí/)).toBeOnTheScreen();
    expect(fakeNoticesModule.sendNotice).not.toHaveBeenCalled();
  });

  it('sin permiso de ubicación marca el lugar en el mapa', async () => {
    isLocationAllowed.mockResolvedValue(false);
    await open('/publicacion/toby/encontre');
    await press('Enviar aviso');
    expect(screen.getByText('Falta marcar dónde estás')).toBeOnTheScreen();
    await press('Marcar el lugar');
    await act(async () =>
      screen
        .getByLabelText('Mapa para marcar dónde está')
        .props.onRegionChangeComplete({ latitude: 7.2, longitude: -73.2 }),
    );
    await press('Usar este lugar');
    await press('Enviar aviso');
    await at('/aviso/toby_ana');
    expect(fakeNoticesModule.sendNotice.mock.calls[0][2].location).toEqual({
      latitude: 7.2,
      longitude: -73.2,
    });
  });

  it('si falla el envío, conserva lo escrito', async () => {
    fakeNoticesModule.sendNotice.mockRejectedValueOnce({ code: 'unavailable' });
    await open('/publicacion/toby/encontre');
    await write('Nota corta', 'Está bien');
    await press('Enviar aviso');
    expect(await screen.findByText(/No pudimos guardar/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Nota corta')).toHaveDisplayValue('Está bien');
  });

  it('avisa cuando ya envió 5 en el día', async () => {
    fakeNoticesModule.isNoticeLimitReached.mockResolvedValue(true);
    await open('/publicacion/toby/encontre');
    expect(await screen.findByText('Ya enviaste 5 avisos hoy')).toBeOnTheScreen();
  });

  it('no avisa dos veces ni sobre su propia mascota', async () => {
    fakeNotices.set([sent]);
    await open('/publicacion/toby');
    await press('Ver mi aviso');
    await at('/aviso/toby_ana');
    await act(async () => router.push('/publicacion/toby/encontre'));
    await at('/aviso/toby_ana');
    await act(async () => router.push('/publicacion/reporte-milo/encontre'));
    await at('/publicacion/reporte-milo');
  });

  it('ve el número del dueño solo mientras lo comparta, y lo llama', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    fakeNotices.set([sent]);
    await open('/avisos');
    expect(screen.getByRole('tab', { name: 'Avisos' })).toBeOnTheScreen();
    await act(async () =>
      fakeNotices.change('toby_ana', {
        ownerName: 'Julián',
        ownerContact: makeContact('3005550178'),
      }),
    );
    expect(screen.getByRole('tab', { name: 'Avisos, 1 sin leer' })).toBeOnTheScreen();
    await press('Julián compartió su número. Sin leer');
    await at('/aviso/toby_ana');
    expect(screen.getByText('300 555 0178')).toBeOnTheScreen();
    await press('Llamar a Julián');
    expect(openURL).toHaveBeenCalledWith('tel:+573005550178');
    expect(fakeNoticesModule.markNotice).toHaveBeenCalledTimes(1);

    await act(async () => fakeNotices.change('toby_ana', { ownerName: '', ownerContact: null }));
    expect(screen.queryByText('300 555 0178')).toBeNull();
  });

  it('agrega y retira su teléfono después, o elimina el aviso', async () => {
    fakeNotices.set([sent]);
    await open('/aviso/toby_ana');
    await press('Agregar mi teléfono');
    await press('Compartir con el dueño de Toby');
    expect(await screen.findByText(/puede llamarte al 300 555 0142/)).toBeOnTheScreen();
    await press('Dejar de compartir mi teléfono');
    expect(screen.queryByText(/puede llamarte al/)).toBeNull();
    await press('Eliminar mi aviso');
    await press('Sí, eliminar');
    await at('/avisos');
    expect(fakeNotices.get()).toEqual([]);
  });
});

describe('el dueño', () => {
  it('ve el aviso en Mis publicaciones y queda como abierto', async () => {
    fakeNotices.set([luisNotice]);
    await open('/mis-publicaciones');
    await press('Ver 1 aviso, 1 nuevo');
    await at('/publicacion/reporte-milo/avisos');
    expect(screen.getByText('Luis')).toBeOnTheScreen();
    expect(screen.getByText('“Está bien”')).toBeOnTheScreen();
    expect(fakeNoticesModule.markNotice).toHaveBeenCalledTimes(1);
    expect(fakeNotices.get()[0].openedAt).not.toBeNull();
  });

  it('comparte su número solo después de confirmar, y lo retira', async () => {
    fakeNotices.set([luisNotice]);
    await open('/publicacion/reporte-milo/avisos');
    expect(screen.queryByRole('button', { name: 'Llamar a Luis' })).toBeNull();
    await press('Compartir mi número');
    expect(screen.getByText('300 555 0142')).toBeOnTheScreen();
    await press('Ahora no');
    expect(fakeNoticesModule.sharePhone).not.toHaveBeenCalled();
    await press('Compartir mi número');
    await press('Compartir con Luis');
    expect(fakeNoticesModule.sharePhone).toHaveBeenCalledWith(
      expect.objectContaining({ id: luisNotice.id }),
      'owner',
      { phone: '3005550142', text: expect.stringContaining('Solo Luis verá tu teléfono') },
      'Ana',
    );
    expect(await screen.findByText(/Luis ya tiene tu número/)).toBeOnTheScreen();
    await press('Dejar de compartir mi número');
    expect(screen.getByText(/Luis no dejó su teléfono/)).toBeOnTheScreen();
  });

  it('sin teléfono en el perfil, lo escribe al compartir', async () => {
    setPhone('');
    fakeNotices.set([luisNotice]);
    await open('/publicacion/reporte-milo/avisos');
    await press('Compartir mi número');
    await press('Compartir con Luis');
    expect(screen.getByText('Escribe tu teléfono')).toBeOnTheScreen();
    await write('Tu teléfono', '300 555 0199');
    await press('Compartir con Luis');
    expect(fakeNotices.get()[0].ownerContact?.phone).toBe('3005550199');
  });

  it('llama a quien dejó su teléfono', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    fakeNotices.set([{ ...luisNotice, finderContact: makeContact('3005550143') }]);
    await open('/publicacion/reporte-milo/avisos');
    await press('Llamar a Luis');
    expect(openURL).toHaveBeenCalledWith('tel:+573005550143');
  });

  it('sin avisos lo dice, y sin conexión no', async () => {
    await open('/publicacion/reporte-milo/avisos');
    expect(screen.getByText('Todavía no hay avisos')).toBeOnTheScreen();
    await act(async () => fakeNotices.fail());
    expect(screen.queryByText('Todavía no hay avisos')).toBeNull();
    expect(screen.getByText('No pudimos traer tus datos')).toBeOnTheScreen();
  });

  it('no abre los avisos de un reporte ajeno', async () => {
    await open('/publicacion/toby/avisos');
    await at('/publicacion/toby');
  });

  it('al cerrar el caso da las gracias', async () => {
    fakeNotices.set([luisNotice]);
    await open('/publicacion/reporte-milo/cerrar');
    await press('Sí, ya está en casa');
    await at('/publicacion/reporte-milo/reencuentro');
    expect(screen.getByText('Luis ayudó en esta búsqueda.')).toBeOnTheScreen();
    await press('Dar las gracias');
    expect(await screen.findByText(/Ya les dimos las gracias/)).toBeOnTheScreen();
    expect(fakeNotices.get()[0].thankedAt).not.toBeNull();
  });
});

describe('escudo contra estafas', () => {
  const ask = {
    askedAt: new Date(Date.now() - 5 * 60_000),
    times: 1,
    answeredAt: null,
  };
  const question = { ...ask, text: '¿Lleva collar?', answer: '' };
  const livePhoto = { ...ask, code: '482', photoPath: null };

  it('el dueño pregunta, con su seña a la vista y sin teléfonos', async () => {
    fakeData.set({ pets: { data: [milo], failed: false } });
    fakeNotices.set([luisNotice]);
    await open('/publicacion/reporte-milo/avisos');
    expect(screen.getByText(/Nunca envíes dinero/)).toBeOnTheScreen();
    await press('Hacerle una pregunta');
    expect(screen.getByText(/En la ficha guardaste: “Lunar en la pata”/)).toBeOnTheScreen();
    await press('Enviar pregunta');
    expect(screen.getByText('Escribe tu pregunta')).toBeOnTheScreen();
    await write('Tu pregunta', 'Llámame al 300 555 0142');
    await press('Enviar pregunta');
    expect(screen.getByText(/Quita el teléfono de aquí/)).toBeOnTheScreen();
    expect(fakeProofsModule.askQuestion).not.toHaveBeenCalled();
    await press('Usar: ¿Cómo tiene la cola?');
    await press('Enviar pregunta');
    expect(await screen.findByText('Preguntaste: “¿Cómo tiene la cola?”')).toBeOnTheScreen();
    expect(screen.getByText(/Esperando su respuesta/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Hacer otra pregunta' })).toBeNull();
  });

  it('el dueño ve la respuesta como nueva y puede preguntar hasta 3 veces', async () => {
    const answer = { ...question, answer: 'Rojo', answeredAt: new Date() };
    fakeNotices.set([{ ...luisNotice, openedAt: new Date(), question: answer }]);
    await open('/avisos');
    expect(screen.getByRole('tab', { name: 'Avisos, 1 sin leer' })).toBeOnTheScreen();
    await press('Luis respondió tu prueba. Sin leer');
    await at('/publicacion/reporte-milo/avisos');
    expect(screen.getByText('“Rojo”')).toBeOnTheScreen();
    expect(screen.getByText(/Respondió en 5 minutos/)).toBeOnTheScreen();
    expect(fakeNoticesModule.markNotice).toHaveBeenCalledTimes(1);
    expect(fakeNotices.get()[0].ownerSeenAt).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Hacer otra pregunta' })).toBeOnTheScreen();
    await act(async () => fakeNotices.change(luisNotice.id, { question: { ...answer, times: 3 } }));
    expect(screen.queryByRole('button', { name: 'Hacer otra pregunta' })).toBeNull();
  });

  it('el dueño pide una foto y ve el número que debe salir', async () => {
    fakeNotices.set([luisNotice]);
    await open('/publicacion/reporte-milo/avisos');
    await press('Pedir una foto de ahora');
    await press('Pedir la foto');
    expect(await screen.findByText('482')).toBeOnTheScreen();
    expect(screen.getByText(/Esperando la foto/)).toBeOnTheScreen();
  });

  it('quien avisó responde una sola vez', async () => {
    fakeNotices.set([sent]);
    await open('/avisos');
    await act(async () => fakeNotices.change('toby_ana', { question }));
    await press('Confirma que tienes a Toby. Sin leer');
    await at('/aviso/toby_ana');
    await press('Enviar respuesta');
    expect(screen.getByText('Escribe tu respuesta')).toBeOnTheScreen();
    await write('Tu respuesta', 'Uno rojo');
    await press('Enviar respuesta');
    expect(await screen.findByText('Respondiste: “Uno rojo”')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Enviar respuesta' })).toBeNull();
  });

  it('la foto del momento sale solo de la cámara', async () => {
    fakeNotices.set([{ ...sent, livePhoto }]);
    await open('/aviso/toby_ana');
    expect(screen.getByLabelText('Número 4 8 2')).toBeOnTheScreen();
    openPicker.mockResolvedValueOnce('sin-permiso');
    await press('Tomar la foto');
    expect(await screen.findByText(/Activa la cámara/)).toBeOnTheScreen();
    await press('Tomar la foto');
    expect(openPicker.mock.calls).toEqual([['camara'], ['camara']]);
    await press('Enviar la foto');
    expect(await screen.findByText('Ya enviaste la foto con el número 482.')).toBeOnTheScreen();
    expect(fakeProofsModule.sendLivePhoto.mock.calls[0][1].uri).toBe('file:///lista.jpg');
  });

  it('con el caso cerrado ya no se pide ni se responde', async () => {
    fakeData.set({
      posts: {
        data: [
          { ...miloPost, status: 'en-casa' },
          { ...toby, status: 'en-casa' },
        ],
        failed: false,
      },
    });
    fakeNotices.set([luisNotice, { ...sent, question }]);
    await open('/publicacion/reporte-milo/avisos');
    expect(screen.queryByRole('button', { name: 'Hacerle una pregunta' })).toBeNull();
    await act(async () => router.push('/aviso/toby_ana'));
    expect(screen.queryByRole('button', { name: 'Enviar respuesta' })).toBeNull();
  });

  it('"Me pidió dinero" llega como reporte, retira el teléfono y bloquea', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    fakeNotices.set([{ ...luisNotice, ownerName: 'Ana', ownerContact: makeContact('3005550142') }]);
    await open('/publicacion/reporte-milo/avisos');
    await press('Me pidió dinero');
    await at('/me-pidio-dinero');
    await press('Llamar al 165');
    expect(openURL).toHaveBeenCalledWith('tel:165');
    await write('¿Qué te pidió? (opcional)', 'Dos millones');
    await press('Enviar reporte');
    await at('/reporte-enviado');
    expect(fakeReportsModule.sendReport).toHaveBeenCalledWith(
      'ana',
      { kind: 'aviso', id: luisNotice.id, personId: 'luis' },
      'dinero',
      'Luis',
      'Dos millones',
    );
    expect(fakeNotices.get()[0].ownerContact).toBeNull();
  });
});
