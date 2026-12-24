import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { Dimensions } from 'react-native';

import { registerUse, SESSION_DAYS } from '@/lib/session-expiry';
import { fakeData, fakePersonalDataModule } from '@/test/fake-data';
import {
  allConsents,
  fake,
  fakeAuthModule,
  fakeConsentsModule,
  fakeFirebaseModule,
} from '@/test/fake-firebase';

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
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const { signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail } =
  fakeAuthModule;
const { createUserWithEmailAndPassword, signInWithCredential } = fakeAuthModule;

const openApp = async (path = '/bienvenida') => {
  await renderRouter('./src/app');
  await waitFor(() => expect(screen).toHavePathname(path));
};
const press = (name: string, role = 'button') =>
  fireEvent.press(screen.getByRole(role as 'button', { name }));
const write = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const EMAIL = 'Correo electrónico';
const PASSWORD = 'Contraseña';
const BIRTH = 'Fecha de nacimiento';
const DATA_BOX = 'Autorizo a PawFinders a usar mis datos como se explica aquí';
const noData = { complete: false, confirmed: true, unreachable: false };
const ana = { name: 'Ana Ruiz', birthDate: '1990-08-25', phone: '3005550142' };

const writePersonal = async () => {
  await write('Nombre', ' Ana Ruiz ');
  await write(BIRTH, '25081990');
  await write('Teléfono', '300 555 0142');
};

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  await AsyncStorage.clear();
  await AsyncStorage.setItem('bienvenida:vista', 'si');
});

describe('diapositivas de bienvenida', () => {
  const scrollTo = (index: number) => {
    const { width } = Dimensions.get('window');
    return fireEvent.scroll(screen.getByTestId('diapositivas'), {
      nativeEvent: { contentOffset: { x: width * index, y: 0 } },
    });
  };
  beforeEach(() => AsyncStorage.removeItem('bienvenida:vista'));

  it('salen antes de crear la cuenta y no vuelven a salir', async () => {
    await openApp();
    expect(await screen.findByText('Juntos las traemos a casa')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Crear cuenta' })).toBeNull();
    await scrollTo(3);
    expect(screen.queryByRole('button', { name: 'Saltar' })).toBeNull();
    await press('Empezar');
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeOnTheScreen();
    expect(await AsyncStorage.getItem('bienvenida:vista')).toBe('si');
  });

  it('se pueden saltar', async () => {
    await openApp();
    await screen.findByText('Juntos las traemos a casa');
    await press('Saltar');
    expect(screen.getByRole('button', { name: 'Ya tengo cuenta' })).toBeOnTheScreen();
  });
});

describe('crear una cuenta', () => {
  const openForm = async () => {
    await openApp();
    await press('Crear cuenta');
    expect(screen).toHavePathname('/registro');
  };

  it('empieza con la casilla sin marcar y no crea la cuenta sin ella', async () => {
    await openForm();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    await writePersonal();
    await write(EMAIL, 'ana@correo.com');
    await write(PASSWORD, 'Bucara2025');
    await press('Crear cuenta');
    expect(screen.getByText('Marca la casilla para crear la cuenta')).toBeOnTheScreen();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('dice qué le falta al correo y a la contraseña', async () => {
    await openForm();
    await write(EMAIL, 'ana@correo');
    await write(PASSWORD, 'bucara25');
    await press('Crear cuenta');
    expect(screen.getByText('Falta el final del correo, por ejemplo .com')).toBeOnTheScreen();
    expect(screen.getByText('A tu contraseña le falta una mayúscula')).toBeOnTheScreen();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('pide el nombre, la fecha de nacimiento y el teléfono', async () => {
    await openForm();
    await write(EMAIL, 'ana@correo.com');
    await write(PASSWORD, 'Bucara2025');
    await press(DATA_BOX, 'checkbox');
    await press('Crear cuenta');
    expect(screen.getByText('Escribe tu nombre')).toBeOnTheScreen();
    expect(screen.getByText('Escribe tu fecha de nacimiento')).toBeOnTheScreen();
    expect(screen.getByText('Escribe tu teléfono')).toBeOnTheScreen();
    expect(screen.getByText('Sube y corrige los datos marcados en rojo')).toBeOnTheScreen();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('no deja crear la cuenta a un menor de 18 años', async () => {
    await openForm();
    await writePersonal();
    await write(BIRTH, `0101${new Date().getFullYear() - 17}`);
    await write(EMAIL, 'ana@correo.com');
    await write(PASSWORD, 'Bucara2025');
    await press(DATA_BOX, 'checkbox');
    await press('Crear cuenta');
    expect(screen.getByText('Para usar PawFinders debes tener 18 años o más')).toBeOnTheScreen();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('pasa por el correo y las normas antes de abrir Inicio', async () => {
    fakeData.set({ personal: noData });
    await openForm();
    await writePersonal();
    await write(EMAIL, ' ana@correo.com ');
    await write(PASSWORD, 'Bucara2025');
    await press('Autorizo a PawFinders a usar mis datos como se explica aquí', 'checkbox');
    await press('Crear cuenta');
    await waitFor(() => expect(screen).toHavePathname('/confirma-correo'));
    expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
      fakeFirebaseModule.auth,
      'ana@correo.com',
      'Bucara2025',
    );
    expect(fakeConsentsModule.acceptConsents).toHaveBeenCalledWith('ana', ['datos']);
    expect(fakePersonalDataModule.saveProfile).toHaveBeenCalledWith('ana', ana);
    expect(sendEmailVerification).toHaveBeenCalledTimes(1);

    await press('Ya lo confirmé');
    expect(await screen.findByText(/Todavía no está confirmado/)).toBeOnTheScreen();

    fake.linkOpened = true;
    await press('Ya lo confirmé');
    await waitFor(() => expect(screen).toHavePathname('/normas'));

    await press('Aceptar y seguir');
    expect(screen.getByText('Marca la casilla para seguir')).toBeOnTheScreen();
    await press('Acepto las normas de la comunidad y los términos de uso', 'checkbox');
    await press('Aceptar y seguir');
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(screen.getAllByRole('tab')).toHaveLength(4);
  });

  it('avisa si el correo ya tiene cuenta', async () => {
    createUserWithEmailAndPassword.mockRejectedValueOnce({ code: 'auth/email-already-in-use' });
    await openForm();
    await write(EMAIL, 'ana@correo.com');
    await write(PASSWORD, 'Bucara2025');
    await writePersonal();
    await press(DATA_BOX, 'checkbox');
    await press('Crear cuenta');
    expect(await screen.findByText(/Ya hay una cuenta con este correo/)).toBeOnTheScreen();
  });
});

describe('iniciar sesión', () => {
  const submit = async () => {
    await openApp();
    await press('Ya tengo cuenta');
    await write(EMAIL, 'ana@correo.com');
    await write(PASSWORD, 'Bucara2025');
    await press('Entrar');
  };

  it('abre Inicio si la cuenta está completa', async () => {
    fake.setConsents(allConsents);
    await submit();
    await waitFor(() => expect(screen).toHavePathname('/'));
  });

  it('no dice si falló el correo o la contraseña', async () => {
    signInWithEmailAndPassword.mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    await submit();
    expect(await screen.findByText('El correo o la contraseña no coinciden.')).toBeOnTheScreen();
  });

  it('muestra el bloqueo y deja reintentar al escribir otra contraseña', async () => {
    signInWithEmailAndPassword.mockRejectedValueOnce({ code: 'auth/too-many-requests' });
    await submit();
    expect(await screen.findByText(/Cuenta bloqueada por un rato/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
    await write(PASSWORD, 'Bucara2026');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });
});

describe('entrar con Google', () => {
  const choose = async (account: string | RegExp) => {
    await press('Continuar con Google');
    await press(account as string);
  };

  it('crea la cuenta sin confirmar el correo y pide los permisos', async () => {
    await openApp();
    await choose(/Camila Rojas/);
    await waitFor(() => expect(screen).toHavePathname('/normas'));
    const [, credential] = signInWithCredential.mock.calls[0];
    expect(JSON.parse(credential.token)).toEqual({
      sub: 'prueba-camila.prueba@gmail.com',
      email: 'camila.prueba@gmail.com',
      email_verified: true,
      name: 'Camila Rojas',
    });
    expect(sendEmailVerification).not.toHaveBeenCalled();
  });

  it('abre Inicio si la cuenta ya está completa', async () => {
    fake.setConsents(allConsents);
    await openApp();
    await press('Ya tengo cuenta');
    await choose(/Mateo Díaz/);
    await waitFor(() => expect(screen).toHavePathname('/'));
  });

  it('pide los datos que Google no da, con el nombre ya escrito', async () => {
    fakeData.set({ personal: noData });
    fake.setConsents(allConsents);
    await openApp();
    await choose(/Camila Rojas/);
    await waitFor(() => expect(screen).toHavePathname('/completar-datos'));
    expect(screen.getByLabelText('Nombre')).toHaveDisplayValue('Camila Rojas');
    expect(screen.getByLabelText('Teléfono')).toHaveDisplayValue('');
  });

  it('sirve con otro correo, y siempre es la misma cuenta', async () => {
    await openApp();
    await choose('Usar otro correo');
    await press('Usar este correo');
    expect(screen.getByText('Escribe tu correo')).toBeOnTheScreen();
    await write(EMAIL, ' Ana@Gmail.com ');
    await press('Usar este correo');
    await waitFor(() => expect(signInWithCredential).toHaveBeenCalledTimes(1));
    const [, credential] = signInWithCredential.mock.calls[0];
    expect(JSON.parse(credential.token)).toMatchObject({
      sub: 'prueba-ana@gmail.com',
      email: 'ana@gmail.com',
    });
  });

  it('se puede cancelar', async () => {
    await openApp();
    await choose('Cancelar');
    await waitFor(() => expect(screen.queryByText('Elige una cuenta de prueba')).toBeNull());
    expect(signInWithCredential).not.toHaveBeenCalled();
  });

  it('dice qué falló y deja repetir', async () => {
    signInWithCredential.mockRejectedValueOnce({ code: 'auth/network-request-failed' });
    await openApp();
    await choose(/Camila Rojas/);
    expect(await screen.findByText(/No pudimos conectarnos/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
  });
});

describe('textos de los permisos', () => {
  it('vuelve a pedir solo el que cambió, sin repetir las normas', async () => {
    fake.setUser('ana@correo.com', true);
    fake.setConsents(['edad-v1', 'datos-v2', 'normas-v1']);
    await openApp('/normas');
    expect(screen.getByText('Revisa tu permiso')).toBeOnTheScreen();
    expect(screen.queryByText('Reportes reales')).toBeNull();
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    await press('Autorizo a PawFinders a usar mis datos como se explica aquí', 'checkbox');
    await press('Aceptar y seguir');
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(fakeConsentsModule.acceptConsents).toHaveBeenCalledWith('ana', ['datos']);
  });

  it('la política abre cada sección al tocarla', async () => {
    await openApp();
    await press('Crear cuenta');
    await press('Leer la política completa', 'link');
    await waitFor(() => expect(screen).toHavePathname('/politica'));
    expect(screen.queryByText('Lo que dice la ley')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /^Tus derechos/ }));
    expect(screen.getByText('Lo que dice la ley')).toBeOnTheScreen();
  });
});

describe('cuentas sin todos sus datos', () => {
  beforeEach(() => {
    fake.setUser('ana@correo.com', true);
    fake.setConsents(allConsents);
    fakeData.set({
      profile: {
        data: { name: 'Ana', phone: '', birthDate: '', photoPath: 'users/ana/profile/1.jpg' },
        failed: false,
      },
      personal: noData,
    });
  });

  it('los pide antes de abrir Inicio, con lo que ya había y sin perder la foto', async () => {
    await openApp('/completar-datos');
    expect(screen.getByLabelText('Nombre')).toHaveDisplayValue('Ana');
    await press('Guardar y seguir');
    expect(screen.getByText('Escribe tu fecha de nacimiento')).toBeOnTheScreen();
    expect(fakePersonalDataModule.saveProfile).not.toHaveBeenCalled();
    await writePersonal();
    await press('Guardar y seguir');
    await waitFor(() => expect(screen).toHavePathname('/'));
    const photo = 'users/ana/profile/1.jpg';
    expect(fakePersonalDataModule.saveProfile).toHaveBeenCalledWith(
      'ana',
      ana,
      { path: photo, uri: null },
      photo,
    );
  });

  it('primero pide los permisos', async () => {
    fake.setConsents(['datos-v2', 'normas-v1']);
    await openApp('/normas');
    await press(DATA_BOX, 'checkbox');
    await press('Aceptar y seguir');
    await waitFor(() => expect(screen).toHavePathname('/completar-datos'));
  });

  it('quien no quiera darlos puede borrar su cuenta', async () => {
    await openApp('/completar-datos');
    await press('Borrar mi cuenta');
    expect(screen).toHavePathname('/borrar-cuenta');
    await press('Conservar mi cuenta');
    expect(screen).toHavePathname('/completar-datos');
  });

  it('sin internet no los pide si no sabe que faltan', async () => {
    fakeData.set({ personal: { complete: false, confirmed: false, unreachable: true } });
    await openApp('/sin-conexion');
  });
});

describe('contraseña olvidada', () => {
  it.each([
    ['tiene cuenta', undefined],
    ['no tiene cuenta', { code: 'auth/user-not-found' }],
  ])('responde igual si el correo %s', async (_, error) => {
    if (error) sendPasswordResetEmail.mockRejectedValueOnce(error);
    await openApp();
    await press('Ya tengo cuenta');
    await write(EMAIL, 'ana@correo.com');
    await press('Olvidé mi contraseña', 'link');
    await press('Enviar enlace');
    await waitFor(() => expect(screen).toHavePathname('/clave-enviada'));
    expect(screen.getByText('ana@correo.com')).toBeOnTheScreen();
    await press('Volver a iniciar sesión');
    expect(screen).toHavePathname('/iniciar-sesion');
  });
});

describe('sesión guardada', () => {
  beforeEach(() => fake.setUser('ana@correo.com', true));

  it('abre Inicio sin volver a entrar, y se puede cerrar desde Ajustes', async () => {
    fake.setConsents(allConsents);
    await openApp('/');
    await fireEvent.press(screen.getByRole('tab', { name: 'Perfil' }));
    expect(screen.getByText(/ana@correo.com/)).toBeOnTheScreen();
    await press('Ajustes');
    await press('Cerrar sesión');
    await waitFor(() => expect(screen).toHavePathname('/bienvenida'));
  });

  it('se cierra tras 30 días sin usar la app', async () => {
    fake.setConsents(allConsents);
    await registerUse(Date.now() - (SESSION_DAYS + 1) * 24 * 60 * 60 * 1000);
    await openApp('/bienvenida');
  });

  it('vuelve a pedir los permisos que no quedaron guardados', async () => {
    await openApp('/normas');
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });

  it('sin internet no confunde permisos sin cargar con permisos sin dar', async () => {
    fake.setConsents([], { confirmed: false, unreachable: true });
    await openApp('/sin-conexion');
    await act(async () => fake.setConsents(allConsents));
    await waitFor(() => expect(screen).toHavePathname('/'));
  });
});
