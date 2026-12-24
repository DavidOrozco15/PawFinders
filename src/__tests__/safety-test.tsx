import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import { fakeAlerts, fakeSettingsModule, misuAlert } from '@/test/fake-alerts';
import { fakeBlocks, fakeReportsModule } from '@/test/fake-blocks';
import { fakeClaims, fakeClaimsModule, lauraClaim } from '@/test/fake-claims';
import { fakeComplaints, fakeComplaintsModule } from '@/test/fake-complaints';
import { fakeData, miloPost } from '@/test/fake-data';
import { allConsents, fake, fakeAuthModule } from '@/test/fake-firebase';
import { fakeNotices, fakeNoticesModule, luisNotice, makeContact } from '@/test/fake-notices';
import { fakeSightings, miloSighting } from '@/test/fake-sightings';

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
jest.mock('@/lib/reports', () => ({
  ...jest.requireActual('@/lib/reports'),
  ...jest.requireActual('@/test/fake-blocks').fakeReportsModule,
}));
jest.mock('@/lib/complaints', () => ({
  ...jest.requireActual('@/lib/complaints'),
  ...jest.requireActual('@/test/fake-complaints').fakeComplaintsModule,
}));
jest.mock('@/lib/near-alerts', () => jest.requireActual('@/test/fake-alerts').fakeNearModule);
jest.mock('@/lib/matches', () => jest.requireActual('@/test/fake-matches').fakeMatchesModule);
jest.mock(
  '@/lib/announcements',
  () => jest.requireActual('@/test/fake-announcements').fakeAnnouncementsModule,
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

const press = (name: string | RegExp, role = 'button') =>
  fireEvent.press(screen.getByRole(role as 'button', { name }));
const open = async (path: string) => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app', { initialUrl: '/' });
  await act(async () => router.push(path as '/'));
};
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));

const toby = { ...miloPost, id: 'toby', name: 'Toby', ownerId: 'julian' };
const julian = { uid: 'julian', label: 'Quien publicó a Toby', createdAt: new Date() };

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  fakeNotices.reset();
  fakeSightings.reset();
  fakeClaims.reset();
  fakeAlerts.reset();
  fakeBlocks.reset();
  fakeComplaints.reset();
  await AsyncStorage.clear();
  fakeData.set({ posts: { data: [miloPost, toby], failed: false } });
});

describe('CON-08: reportar y bloquear', () => {
  it('reporta una publicación, bloquea a su dueño y deja de mostrarla', async () => {
    await open('/publicacion/toby');
    await press('Reportar publicación');
    await at('/reportar');
    await press('Enviar reporte');
    expect(screen.getByText('Elige qué pasa')).toBeOnTheScreen();
    expect(fakeReportsModule.sendReport).not.toHaveBeenCalled();

    await press('Pide dinero para devolverla', 'radio');
    await press('Enviar reporte');
    await at('/reporte-enviado');
    expect(fakeReportsModule.sendReport).toHaveBeenCalledWith(
      'ana',
      { kind: 'publicacion', id: 'toby', personId: 'julian' },
      'dinero',
      'Quien publicó a Toby',
      '',
    );

    await act(async () => router.push('/publicacion/toby'));
    expect(await screen.findByText('Bloqueaste a esta persona')).toBeOnTheScreen();
    expect(screen.queryByText('Collar verde')).toBeNull();
  });

  it('se puede reportar sin bloquear', async () => {
    await open('/publicacion/toby');
    await press('Reportar publicación');
    await press('Otra cosa', 'radio');
    await press('Bloquear a esta persona', 'switch');
    await press('Enviar reporte');
    await at('/reporte-enviado');
    expect(fakeReportsModule.sendReport.mock.calls[0][3]).toBeNull();
    expect(screen.queryByText(/ya no verás publicaciones/)).toBeNull();
  });

  it('una publicación propia no se reporta', async () => {
    await open('/publicacion/reporte-milo');
    expect(screen.queryByRole('button', { name: 'Reportar publicación' })).toBeNull();
  });

  it('PRI-02: al bloquear a quien avisó, deja de ver el teléfono que se le compartió', async () => {
    fakeNotices.set([{ ...luisNotice, ownerContact: makeContact('3005550142') }]);
    await open('/publicacion/reporte-milo/avisos');
    await press('Reportar abuso');
    await press('Me acosa o me amenaza', 'radio');
    await press('Enviar reporte');
    await at('/reporte-enviado');
    expect(fakeNoticesModule.withdrawPhone).toHaveBeenCalledWith(
      expect.objectContaining({ id: luisNotice.id }),
      'owner',
    );
    expect(fakeNotices.get()[0].ownerContact).toBeNull();
  });

  it('lo que envía una persona bloqueada no se ve en Avisos', async () => {
    fakeNotices.set([luisNotice]);
    fakeSightings.set([miloSighting]);
    fakeAlerts.setNear([misuAlert]);
    await open('/avisos');
    expect(await screen.findByText('Luis tiene a Milo')).toBeOnTheScreen();
    expect(screen.getByText('Alguien vio a Milo')).toBeOnTheScreen();
    expect(screen.getByText('Misu se perdió cerca de ti')).toBeOnTheScreen();
    await act(async () =>
      fakeBlocks.set([
        { uid: 'luis', label: 'Luis', createdAt: new Date() },
        { uid: 'eva', label: 'Quien publicó a Misu', createdAt: new Date() },
      ]),
    );
    expect(screen.queryByText('Luis tiene a Milo')).toBeNull();
    expect(screen.queryByText('Alguien vio a Milo')).toBeNull();
    expect(screen.queryByText('Misu se perdió cerca de ti')).toBeNull();
  });

  it('se desbloquea desde Ajustes', async () => {
    fakeBlocks.set([julian]);
    await open('/ajustes');
    await press('Personas bloqueadas. 1');
    await press('Desbloquear: Quien publicó a Toby');
    expect(await screen.findByText('No has bloqueado a nadie')).toBeOnTheScreen();
  });
});

describe('PER-03: mis datos', () => {
  it('muestra lo guardado y lleva a corregirlo', async () => {
    fakeData.set({
      profile: {
        data: { name: 'Ana', phone: '3005550142', birthDate: '1990-08-25', photoPath: null },
        failed: false,
      },
    });
    await open('/mis-datos');
    expect(screen.getByText('Ana, ana@correo.com')).toBeOnTheScreen();
    expect(screen.getByText('300 555 0142')).toBeOnTheScreen();
    expect(screen.getByText(/Lo aceptaste el 3 de febrero/)).toBeOnTheScreen();
    expect(screen.getByText('Correo por definir')).toBeOnTheScreen();
    await press('Corregir mi teléfono');
    await at('/editar-perfil');
  });

  it('retira la zona y cada teléfono compartido, en avisos y en reclamos', async () => {
    fakeNotices.set([{ ...luisNotice, ownerContact: makeContact('3005550142') }]);
    fakeClaims.set([
      { ...lauraClaim, id: 'canela_ana', postId: 'canela', keeperId: 'eva', claimantId: 'ana' },
    ]);
    fakeClaims.setPhone('canela_ana', '3005550142');
    fakeAlerts.setSettings({
      zone: { source: 'zona', location: { latitude: 7, longitude: -73 }, place: '' },
      zoneConsentId: 'uno',
    });
    await open('/mis-datos');
    await press('Retirar mi zona de avisos');
    expect(fakeSettingsModule.removeAlertZone).toHaveBeenCalled();
    await press('Dejar de compartir mi teléfono con Luis');
    await waitFor(() => expect(fakeNotices.get()[0].ownerContact).toBeNull());
    await press('Dejar de compartir mi teléfono con quien la cuida');
    expect(fakeClaimsModule.withdrawClaimantPhone).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText(/Tu teléfono, con/)).toBeNull());
  });
});

describe('PER-04: borrar la cuenta', () => {
  const respond = (ok: boolean) => {
    const request = jest.fn(async () => ({ ok }) as Response);
    global.fetch = request as unknown as typeof fetch;
    return request;
  };
  const original = global.fetch;
  afterEach(() => {
    global.fetch = original;
  });
  const confirm = async () => {
    await press('Entiendo que voy a perder mi cuenta y mis datos', 'checkbox');
    await fireEvent.changeText(
      screen.getByLabelText('Escribe tu contraseña para confirmar'),
      'Clave123',
    );
    await press('Borrar mi cuenta');
  };

  it('pide la casilla y la contraseña antes de borrar', async () => {
    const request = respond(true);
    await open('/borrar-cuenta');
    await press('Borrar mi cuenta');
    expect(screen.getByText('Marca la casilla para seguir')).toBeOnTheScreen();
    expect(screen.getByText('Escribe tu contraseña')).toBeOnTheScreen();
    expect(request).not.toHaveBeenCalled();
  });

  it('borra la cuenta, limpia el teléfono y vuelve a la bienvenida', async () => {
    const request = respond(true);
    await AsyncStorage.setItem('primeros-pasos:ana', '{}');
    await AsyncStorage.setItem('primeros-pasos:eva', '{}');
    await open('/borrar-cuenta');
    await confirm();
    await at('/bienvenida');
    expect(screen.getByText(/Tu cuenta y tus datos ya se borraron/)).toBeOnTheScreen();
    expect(request).toHaveBeenCalledWith(
      expect.stringMatching(/\/borrar-cuenta\/confirmar$/),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer token' }),
      }),
    );
    expect(await AsyncStorage.getItem('primeros-pasos:ana')).toBeNull();
    expect(await AsyncStorage.getItem('primeros-pasos:eva')).toBe('{}');
  });

  it('con la contraseña equivocada no borra nada', async () => {
    const request = respond(true);
    fakeAuthModule.reauthenticateWithCredential.mockRejectedValueOnce({
      code: 'auth/invalid-credential',
    });
    await open('/borrar-cuenta');
    await confirm();
    expect(await screen.findByText('La contraseña no coincide.')).toBeOnTheScreen();
    expect(request).not.toHaveBeenCalled();
    expect(fakeAuthModule.signOut).not.toHaveBeenCalled();
  });

  describe('de una cuenta de Google', () => {
    const openGoogle = async () => {
      await open('/borrar-cuenta');
      await act(async () =>
        fake.setUser('camila.prueba@gmail.com', true, { provider: 'google.com' }),
      );
      expect(screen.queryByLabelText('Escribe tu contraseña para confirmar')).toBeNull();
      await press('Entiendo que voy a perder mi cuenta y mis datos', 'checkbox');
      await press('Borrar mi cuenta');
    };

    it('se confirma eligiendo la cuenta, sin contraseña', async () => {
      const request = respond(true);
      await openGoogle();
      expect(request).not.toHaveBeenCalled();
      await press(/Camila Rojas/);
      await at('/bienvenida');
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('con otra cuenta de Google no borra nada', async () => {
      const request = respond(true);
      fakeAuthModule.reauthenticateWithCredential.mockRejectedValueOnce({
        code: 'auth/user-mismatch',
      });
      await openGoogle();
      await press(/Mateo Díaz/);
      expect(
        await screen.findByText(/Elige la cuenta de Google con la que entras/),
      ).toBeOnTheScreen();
      expect(request).not.toHaveBeenCalled();
    });
  });

  it('si el servidor falla, la cuenta sigue abierta y se puede repetir', async () => {
    respond(false);
    await open('/borrar-cuenta');
    await confirm();
    expect(await screen.findByText(/No pudimos terminar de borrar tu cuenta/)).toBeOnTheScreen();
    expect(screen).toHavePathname('/borrar-cuenta');
    expect(fakeAuthModule.signOut).not.toHaveBeenCalled();
  });

  it('retirar el permiso de datos explica por qué borra la cuenta', async () => {
    await open('/mis-datos');
    await press('Retirar el permiso para usar mis datos');
    await at('/borrar-cuenta');
    expect(screen.getByText(/retirarlo borra tu cuenta/)).toBeOnTheScreen();
  });
});

describe('PER-05: ayuda', () => {
  it('muestra otra vez las diapositivas de bienvenida', async () => {
    await open('/ayuda');
    await press(/^Conoce PawFinders/);
    await at('/conoce');
    expect(screen.getByText('Juntos las traemos a casa')).toBeOnTheScreen();
    await press('Saltar');
    await at('/ayuda');
  });

  it('llama al 123 sin indicativo y no deja llamar a un teléfono sin confirmar', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await open('/ayuda');
    await press('Llamar al 123, Policía');
    expect(openURL).toHaveBeenCalledWith('tel:123');
    expect(screen.getAllByText(/Teléfono por confirmar/)).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Veterinarias/ })).toBeNull();
  });

  it('abre y cierra una respuesta', async () => {
    await open('/ayuda');
    expect(screen.queryByText(/No envíes dinero/)).toBeNull();
    await press(/Me piden dinero/);
    expect(screen.getByText(/No envíes dinero/)).toBeOnTheScreen();
  });
});

describe('PER-05: Escríbenos', () => {
  it('envía un mensaje desde Ayuda y muestra la respuesta cuando llega', async () => {
    await open('/ayuda');
    await press(/^Escríbenos/);
    await at('/escribenos');
    await press('Enviar mensaje');
    expect(screen.getByText('Elige una opción')).toBeOnTheScreen();
    expect(screen.getByText(/Cuéntanos un poco más/)).toBeOnTheScreen();
    expect(fakeComplaintsModule.sendComplaint).not.toHaveBeenCalled();

    await press('¿De qué se trata?: Sugerencia');
    await fireEvent.changeText(screen.getByLabelText('Tu mensaje'), 'Quiero poner dos fotos');
    await press('Enviar mensaje');
    expect(await screen.findByText('Recibimos tu mensaje')).toBeOnTheScreen();
    expect(fakeComplaintsModule.sendComplaint).toHaveBeenCalledWith(
      'ana',
      expect.objectContaining({ kind: 'sugerencia', text: 'Quiero poner dos fotos' }),
    );
    expect(screen.getByLabelText('Tu mensaje').props.value).toBe('');
    expect(screen.getByText('Aún sin respuesta')).toBeOnTheScreen();

    await act(async () =>
      fakeComplaints.set([
        {
          id: 'uno',
          kind: 'sugerencia',
          text: 'Quiero poner dos fotos',
          createdAt: new Date(),
          reply: 'Buena idea, lo haremos.',
          unread: true,
          repliedAt: new Date(),
        },
      ]),
    );
    expect(screen.getByText('Buena idea, lo haremos.')).toBeOnTheScreen();
    await waitFor(() => expect(fakeComplaintsModule.markReply).toHaveBeenCalledWith('uno'));
  });

  it('la respuesta sale en Avisos hasta que se lee', async () => {
    fakeComplaints.set([
      {
        id: 'uno',
        kind: 'queja',
        text: 'No me llegan avisos',
        createdAt: new Date(),
        reply: 'Ya quedó.',
        unread: true,
        repliedAt: new Date(),
      },
    ]);
    await open('/avisos');
    expect(screen.getByRole('tab', { name: 'Avisos, 1 sin leer' })).toBeOnTheScreen();
    await press('Respondimos tu mensaje. Sin leer');
    await at('/escribenos');
    expect(await screen.findByText('Ya quedó.')).toBeOnTheScreen();
    await act(async () => router.back());
    expect(await screen.findByRole('tab', { name: 'Avisos' })).toBeOnTheScreen();
  });

  it('si falla el envío no pierde lo escrito y lo repite con el mismo código', async () => {
    fakeComplaintsModule.sendComplaint.mockRejectedValueOnce(new Error('falló'));
    await open('/escribenos');
    await press('¿De qué se trata?: Queja');
    await fireEvent.changeText(screen.getByLabelText('Tu mensaje'), 'No me llegan avisos');
    await press('Enviar mensaje');
    expect(await screen.findByText(/Algo falló de nuestro lado/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Tu mensaje').props.value).toBe('No me llegan avisos');
    await press('Enviar mensaje');
    await screen.findByText('Recibimos tu mensaje');
    const [first, second] = fakeComplaintsModule.sendComplaint.mock.calls;
    expect(second[1].id).toBe(first[1].id);
  });
});

describe('SEG-09: decisiones del panel', () => {
  it('una cuenta suspendida solo ve el motivo y puede pedir que la revisen', async () => {
    await open('/mapa');
    await act(async () =>
      fake.setSuspension({ reason: 'acoso', message: 'Tres personas lo contaron.', until: null }),
    );
    await at('/suspendida');
    expect(screen.getByText(/Otras personas reportaron acoso/)).toBeOnTheScreen();
    expect(screen.getByText('Tres personas lo contaron.')).toBeOnTheScreen();
    await act(async () => router.push('/mapa'));
    await at('/suspendida');

    await press('Pedir que la revisen');
    await at('/escribenos');
    await fireEvent.changeText(screen.getByLabelText('Tu mensaje'), 'Fue un malentendido');
    await press('Enviar mensaje');
    await screen.findByText('Recibimos tu mensaje');
    expect(fakeComplaintsModule.sendComplaint).toHaveBeenCalledWith(
      'ana',
      expect.objectContaining({ kind: 'apelacion' }),
    );

    await act(async () => fake.setSuspension(null));
    await act(async () => router.push('/mapa'));
    await at('/mapa');
  });

  it('el dueño de una publicación retirada ve por qué y no la puede editar', async () => {
    fakeData.set({
      posts: {
        data: [
          {
            ...miloPost,
            status: 'retirada',
            removal: { reason: 'dinero', message: 'Quita el precio.' },
          },
        ],
        failed: false,
      },
    });
    await open('/publicacion/reporte-milo');
    expect(await screen.findByText('Retiramos esta publicación')).toBeOnTheScreen();
    expect(screen.getByText(/Pide dinero por la mascota/)).toBeOnTheScreen();
    expect(screen.getByText('Quita el precio.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    await act(async () => router.push('/mis-publicaciones'));
    expect(await screen.findByText(/Retirad[oa]/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });
});
