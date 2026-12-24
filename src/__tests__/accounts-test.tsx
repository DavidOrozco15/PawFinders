import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { Dimensions } from 'react-native';

import { registerUse, SESSION_DAYS } from '@/lib/session-expiry';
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
jest.mock('@/lib/pets', () => jest.requireActual('@/test/fake-data').fakePetsModule);
jest.mock('@/lib/posts', () => jest.requireActual('@/test/fake-data').fakePostsModule);
jest.mock('@/lib/notices', () => jest.requireActual('@/test/fake-notices').fakeNoticesModule);
jest.mock(
  '@/lib/alert-settings',
  () => jest.requireActual('@/test/fake-alerts').fakeSettingsModule,
);
jest.mock('@/lib/blocked-people', () => jest.requireActual('@/test/fake-blocks').fakeBlocksModule);
jest.mock('@/lib/near-alerts', () => jest.requireActual('@/test/fake-alerts').fakeNearModule);
jest.mock('@/lib/claims', () => jest.requireActual('@/test/fake-claims').fakeClaimsModule);
jest.mock('@/lib/sightings', () => jest.requireActual('@/test/fake-sightings').fakeSightingsModule);
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const { signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail } =
  fakeAuthModule;
const { createUserWithEmailAndPassword } = fakeAuthModule;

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

beforeEach(async () => {
  jest.clearAllMocks();
  fake.reset();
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

  it('empieza con las dos casillas sin marcar y no crea la cuenta sin ellas', async () => {
    await openForm();
    for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked();
    await write(EMAIL, 'ana@correo.com');
    await write(PASSWORD, 'Bucara2025');
    await press('Tengo 18 años o más', 'checkbox');
    await press('Crear cuenta');
    expect(screen.getByText('Marca las dos casillas para crear la cuenta')).toBeOnTheScreen();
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

  it('pasa por el correo y las normas antes de abrir Inicio', async () => {
    await openForm();
    await write(EMAIL, ' ana@correo.com ');
    await write(PASSWORD, 'Bucara2025');
    await press('Tengo 18 años o más', 'checkbox');
    await press('Autorizo a PawFinders a usar mis datos como se explica aquí', 'checkbox');
    await press('Crear cuenta');
    await waitFor(() => expect(screen).toHavePathname('/confirma-correo'));
    expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
      fakeFirebaseModule.auth,
      'ana@correo.com',
      'Bucara2025',
    );
    expect(fakeConsentsModule.acceptConsents).toHaveBeenCalledWith('ana', ['edad', 'datos']);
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
    for (const box of screen.getAllByRole('checkbox')) await fireEvent.press(box);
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

describe('textos de los permisos', () => {
  it('vuelve a pedir solo el que cambió, sin repetir las normas', async () => {
    fake.setUser('ana@correo.com', true);
    fake.setConsents(['edad-v1', 'datos-v1', 'normas-v1']);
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
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('sin internet no confunde permisos sin cargar con permisos sin dar', async () => {
    fake.setConsents([], { confirmed: false, unreachable: true });
    await openApp('/sin-conexion');
    await act(async () => fake.setConsents(allConsents));
    await waitFor(() => expect(screen).toHavePathname('/'));
  });
});
