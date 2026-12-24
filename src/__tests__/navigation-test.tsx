import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const openApp = () => renderRouter('./src/app');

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
    ['Ver el mapa', '/mapa'],
    ['Perdí mi mascota', '/publicar'],
    ['Vi o encontré una mascota', '/publicar'],
    ['Mis mascotas', '/mis-mascotas'],
    ['Ayuda y emergencias', '/ayuda'],
  ])('el bloque "%s" abre %s', async (label, path) => {
    await openApp();
    await fireEvent.press(screen.getByText(label));
    expect(screen).toHavePathname(path);
  });
});
