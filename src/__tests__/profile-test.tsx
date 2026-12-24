import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import { UserError } from '@/lib/saving';
import { fakeData, fakePersonalDataModule, fakePetsModule, milo } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';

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
  openPicker: jest.fn(),
  preparePhoto: jest.fn(async () => 'file:///lista.jpg'),
  isCameraAllowed: jest.fn(async () => false),
  getPhotoUrl: jest.fn(async () => 'http://fotos/guardada.jpg'),
}));
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const { openPicker, preparePhoto } = jest.requireMock('@/lib/photos');

const press = (name: string, role = 'button') =>
  fireEvent.press(screen.getByRole(role as 'button', { name }));
const write = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const open = async (path: string) => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app', { initialUrl: path });
  await waitFor(() => expect(screen).toHavePathname(path));
};

beforeEach(() => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
});

describe('perfil', () => {
  const openForm = async () => {
    await open('/perfil');
    await press('Editar perfil. Sin nombre', 'link');
    expect(screen).toHavePathname('/editar-perfil');
  };

  it('guarda el nombre y el teléfono, y los muestra al volver', async () => {
    await openForm();
    await write('Nombre', ' Ana Ruiz ');
    await write('Fecha de nacimiento', '25081990');
    await write('Teléfono', '+57 300 555 0142');
    await press('Guardar cambios');
    await waitFor(() => expect(screen).toHavePathname('/perfil'));
    expect(fakePersonalDataModule.saveProfile).toHaveBeenCalledWith(
      'ana',
      { name: 'Ana Ruiz', birthDate: '1990-08-25', phone: '3005550142' },
      { path: null, uri: null },
      null,
    );
    expect(screen.getByText('Ana Ruiz')).toBeOnTheScreen();
    expect(screen.getByText('300 555 0142, solo tú lo ves')).toBeOnTheScreen();
  });

  it('no guarda sin nombre ni con un teléfono incompleto', async () => {
    await openForm();
    await write('Teléfono', '300 555');
    await press('Guardar cambios');
    expect(screen.getByText('Escribe tu nombre')).toBeOnTheScreen();
    expect(screen.getByText(/Escribe los 10 números/)).toBeOnTheScreen();
    expect(fakePersonalDataModule.saveProfile).not.toHaveBeenCalled();
  });

  it('sin conexión no abre el formulario vacío sobre los datos guardados', async () => {
    fakeData.set({ profile: { failed: true } });
    await open('/editar-perfil');
    expect(screen.getByText('No pudimos traer tus datos')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Nombre')).toBeNull();
    await act(async () =>
      fakeData.set({
        profile: {
          data: { name: 'Ana', phone: '', birthDate: '1990-08-25', photoPath: null },
          failed: false,
        },
      }),
    );
    expect(screen.getByLabelText('Nombre')).toHaveDisplayValue('Ana');
  });

  it('avisa si no se pudo guardar y conserva lo escrito', async () => {
    fakePersonalDataModule.saveProfile.mockRejectedValueOnce({ code: 'deadline-exceeded' });
    await openForm();
    await write('Nombre', 'Ana');
    await write('Fecha de nacimiento', '25081990');
    await write('Teléfono', '3005550142');
    await press('Guardar cambios');
    expect(await screen.findByText(/No pudimos guardar/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Nombre')).toHaveDisplayValue('Ana');
  });
});

describe('mis mascotas', () => {
  it('registra una mascota con foto', async () => {
    openPicker.mockResolvedValueOnce({ uris: ['file:///original.heic'] });
    await open('/mis-mascotas');
    await press('Registrar mascota');
    expect(screen).toHavePathname('/mascota/nueva');
    await press('Agregar foto');
    await press('Elegir de la galería');
    expect(await screen.findByRole('button', { name: 'Cambiar foto' })).toBeOnTheScreen();
    expect(preparePhoto).toHaveBeenCalledWith('file:///original.heic');

    await write('Nombre', 'Canela');
    await press('Especie: Perro');
    await write('Edad en años (aproximada)', '2');
    await press('Guardar ficha');
    await waitFor(() => expect(screen).toHavePathname('/mis-mascotas'));
    expect(fakePetsModule.savePet).toHaveBeenCalledWith(
      'ana',
      'nueva',
      expect.objectContaining({
        name: 'Canela',
        species: 'perro',
        birthYear: new Date().getFullYear() - 2,
        sex: null,
      }),
      [{ path: null, uri: 'file:///lista.jpg' }],
      [],
    );
    expect(screen.getByText('Canela')).toBeOnTheScreen();
  });

  it('pide el nombre y la especie', async () => {
    await open('/mascota/nueva');
    await press('Guardar ficha');
    expect(screen.getByText('Escribe el nombre de tu mascota')).toBeOnTheScreen();
    expect(screen.getByText('Elige una especie')).toBeOnTheScreen();
    expect(fakePetsModule.savePet).not.toHaveBeenCalled();
  });

  it('muestra la ficha y esconde la seña secreta hasta tocarla', async () => {
    fakeData.set({ pets: { data: [milo], failed: false } });
    await open('/mis-mascotas');
    await press('Ver la ficha de Milo');
    expect(screen).toHavePathname('/mascota/milo');
    expect(screen.getByText('Gato criollo, naranja')).toBeOnTheScreen();
    expect(screen.getByText('3 años, macho')).toBeOnTheScreen();
    expect(screen.queryByText('Lunar en la pata')).toBeNull();
    await press('Ver seña secreta');
    expect(screen.getByText('Lunar en la pata')).toBeOnTheScreen();
  });

  it('elimina una ficha solo después de confirmar', async () => {
    fakeData.set({ pets: { data: [milo], failed: false } });
    await open('/mis-mascotas');
    await press('Ver la ficha de Milo');
    await press('Editar ficha');
    await press('Eliminar ficha');
    expect(fakePetsModule.deletePet).not.toHaveBeenCalled();
    await press('Sí, eliminar');
    await waitFor(() => expect(screen).toHavePathname('/mis-mascotas'));
    expect(fakePetsModule.deletePet).toHaveBeenCalledWith('ana', milo);
    expect(screen.queryByText('Milo')).toBeNull();
  });
});

describe('fotos', () => {
  const openSheet = async () => {
    await open('/mascota/nueva');
    await write('Nombre', 'Canela');
    await press('Agregar foto');
  };

  it('si se niega la cámara, dice qué hacer y conserva lo escrito', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    openPicker.mockResolvedValueOnce('sin-permiso');
    await openSheet();
    await press('Tomar una foto');
    expect(await screen.findByText('No tenemos acceso a tu cámara')).toBeOnTheScreen();
    await press('Abrir ajustes');
    expect(openSettings).toHaveBeenCalled();
    await press('Volver al formulario');
    expect(screen.getByLabelText('Nombre')).toHaveDisplayValue('Canela');
  });

  it('agrega varias de una vez, cambia la principal y quita una', async () => {
    const paths = ['a', 'b'].map((name) => `users/ana/pets/milo/${name}.jpg`);
    const pet = { ...milo, photoPath: paths[0], morePhotos: [paths[1]] };
    fakeData.set({ pets: { data: [pet], failed: false } });
    openPicker.mockResolvedValueOnce({ uris: ['file:///1', 'file:///2'] });
    preparePhoto.mockResolvedValueOnce('file:///c.jpg').mockResolvedValueOnce('file:///d.jpg');
    await open('/mascota/milo/editar');
    await press('Agregar más fotos');
    await press('Elegir de la galería');
    await press('Cambiar foto 4');
    expect(openPicker).toHaveBeenCalledWith('galeria', 2);
    // Ya están las 4.
    expect(screen.queryByRole('button', { name: 'Agregar más fotos' })).toBeNull();
    await press('Poner de principal');
    await press('Cambiar foto 2');
    await press('Quitar la foto');
    await press('Guardar cambios');
    await waitFor(() => expect(fakePetsModule.savePet).toHaveBeenCalled());
    const [, , , photos, previous] = fakePetsModule.savePet.mock.calls[0] as unknown[];
    expect(photos).toEqual([
      { path: null, uri: 'file:///d.jpg' },
      { path: paths[1], uri: null },
      { path: null, uri: 'file:///c.jpg' },
    ]);
    expect(previous).toEqual(paths);
  });

  it('explica por qué no sirve un archivo', async () => {
    openPicker.mockResolvedValueOnce({ uris: ['file:///roto'] });
    preparePhoto.mockRejectedValueOnce(new UserError('No pudimos abrir esa foto.'));
    await openSheet();
    await press('Elegir de la galería');
    expect(await screen.findByText('No pudimos abrir esa foto.')).toBeOnTheScreen();
  });
});
