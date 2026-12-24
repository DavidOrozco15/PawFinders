import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { allConsents, fake } from '@/test/fake-firebase';

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-maps', () => jest.requireActual('@/test/fake-map').fakeMapsModule);
jest.mock('@/lib/location', () => ({
  BUCARAMANGA: { latitude: 7.1193, longitude: -73.1227 },
  isLocationAllowed: jest.fn(async () => false),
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
jest.mock('@/lib/consents', () => ({
  ...jest.requireActual('@/lib/consents'),
  ...jest.requireActual('@/test/fake-firebase').fakeConsentsModule,
}));

const openApp = async () => {
  fake.setUser('ana@correo.com', true);
  fake.setConsents(allConsents);
  await renderRouter('./src/app');
  await waitFor(() => expect(screen).toHavePathname('/'));
};

describe('barra inferior', () => {
  it('muestra las 4 pestañas de la primera versión, sin Adopta', async () => {
    await openApp();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    for (const name of ['Inicio', 'Mapa', 'Avisos', 'Perfil']) {
      expect(screen.getByRole('tab', { name })).toBeOnTheScreen();
    }
    expect(screen.queryByText('Adopta')).toBeNull();
  });

  it.each([
    ['Mapa', '/mapa'],
    ['Avisos', '/avisos'],
    ['Perfil', '/perfil'],
  ])('abre %s y la marca como activa', async (name, path) => {
    await openApp();
    await fireEvent.press(screen.getByRole('tab', { name }));
    expect(screen).toHavePathname(path);
    expect(screen.getByRole('tab', { name })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Inicio' })).not.toBeSelected();
  });
});

describe('panel de inicio', () => {
  it.each([
    ['Ninguna perdida en la ciudad', '/mapa'],
    ['Perdí mi mascota', '/publicar/datos'],
    ['Vi o encontré una mascota', '/publicar'],
    ['Mis mascotas', '/mis-mascotas'],
    ['Ayuda y emergencias', '/ayuda'],
  ])('el bloque "%s" abre %s', async (label, path) => {
    await openApp();
    await fireEvent.press(await screen.findByText(label));
    await waitFor(() => expect(screen).toHavePathname(path));
  });
});
