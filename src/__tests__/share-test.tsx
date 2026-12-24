import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as Sharing from 'expo-sharing';
import { Linking, Share } from 'react-native';

import { fakeClaims } from '@/test/fake-claims';
import { fakeData, miloPost } from '@/test/fake-data';
import { allConsents, fake } from '@/test/fake-firebase';

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-maps', () => jest.requireActual('@/test/fake-map').fakeMapsModule);
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('expo-print', () => ({ printAsync: jest.fn(async () => {}) }));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'file:///cartel.jpg'),
}));
jest.mock('expo-asset', () => ({
  ...jest.requireActual('expo-asset'),
  Asset: { fromModule: () => ({ downloadAsync: async () => ({ localUri: null }) }) },
}));
jest.mock('expo-file-system', () => ({
  Paths: {},
  File: class {
    exists = false;
    static async downloadFileAsync() {
      return { base64: async () => 'Rk9UTw==' };
    }
  },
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
jest.mock('@/lib/photos', () => ({ getPhotoUrl: jest.fn(async () => 'http://fotos/milo.jpg') }));
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const open = async (path: string) => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app', { initialUrl: '/' });
  await act(async () => router.push(path as '/'));
};
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));

const toby = { ...miloPost, id: 'toby', name: 'Toby', ownerId: 'julian' };
const found = { ...toby, id: 'encontrada', name: '', status: 'encontrada' as const };
const home = { ...miloPost, id: 'en-casa', status: 'en-casa' as const };
const SIGN = 'Oreja izquierda doblada';

beforeEach(() => {
  jest.clearAllMocks();
  fake.reset();
  fakeData.reset();
  fakeClaims.reset();
  fakeData.set({ posts: { data: [miloPost, toby, found, home], failed: false } });
  fakeData.setSecretSign(found.id, SIGN);
});

describe('compartir', () => {
  it('cualquier persona comparte por WhatsApp, otras apps o enlace', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await open('/publicacion/toby');
    await press('Compartir');
    expect(screen.getByText('Compartir a Toby')).toBeOnTheScreen();

    await press('WhatsApp');
    const [url] = openURL.mock.calls[0];
    expect(url).toMatch(/^whatsapp:\/\/send\?text=/);
    expect(decodeURIComponent(url)).toMatch(/Se busca a Toby\.[^]*:5000\/p\/toby$/);

    await press('Más apps');
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining('/p/toby') });

    await press('Copiar enlace');
    expect(await screen.findByText('Enlace copiado')).toBeOnTheScreen();
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
      expect.stringMatching(/^http:\/\/[^/]+:5000\/p\/toby$/),
    );
  });

  it('dice qué hacer si el teléfono no tiene WhatsApp', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('sin app'));
    await open('/publicacion/toby');
    await press('Compartir');
    await press('WhatsApp');
    expect(await screen.findByText(/No pudimos abrir WhatsApp/)).toBeOnTheScreen();
  });

  it('un caso cerrado no se comparte', async () => {
    await open('/publicacion/en-casa');
    expect(screen.queryByRole('button', { name: 'Compartir' })).toBeNull();
    await act(async () => router.push('/publicacion/en-casa/cartel' as '/'));
    await at('/publicacion/en-casa');
  });
});

describe('cartel', () => {
  it('se envía como imagen cuando la foto ya cargó', async () => {
    await open('/publicacion/toby');
    await press('Compartir');
    await press('Cartel con código QR');
    await at('/publicacion/toby/cartel');
    expect(screen.getByText('SE BUSCA')).toBeOnTheScreen();
    expect(screen.getByLabelText('Código QR que abre la publicación')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Enviar por WhatsApp' })).toBeDisabled();

    await fireEvent(await screen.findByLabelText('Foto de Toby'), 'load');
    await press('Enviar por WhatsApp');
    await waitFor(() =>
      expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cartel.jpg', expect.anything()),
    );
  });

  it('se guarda en PDF con la foto adentro', async () => {
    await open('/publicacion/reporte-milo/busqueda');
    await fireEvent.press(screen.getByRole('link', { name: /Cartel con QR/ }));
    await at('/publicacion/reporte-milo/cartel');
    await press('Guardar PDF para imprimir');
    await waitFor(() => expect(Print.printAsync).toHaveBeenCalled());
    const { html } = jest.mocked(Print.printAsync).mock.calls[0][0];
    expect(html).toContain('Milo');
    expect(html).toContain('data:image/jpeg;base64,Rk9UTw==');
    expect(html).not.toContain(miloPost.description);
  });

  it('el de una encontrada no lleva la seña secreta', async () => {
    await open('/publicacion/encontrada/cartel');
    expect(screen.getByText('¿LO CONOCES?')).toBeOnTheScreen();
    await press('Guardar PDF para imprimir');
    await waitFor(() => expect(Print.printAsync).toHaveBeenCalled());
    expect(jest.mocked(Print.printAsync).mock.calls[0][0].html).not.toContain(SIGN);
  });
});
