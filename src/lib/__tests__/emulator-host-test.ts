import { getEmulatorHost } from '../emulator-host';

describe('getEmulatorHost', () => {
  it('usa la dirección del computador en un teléfono real', () => {
    expect(getEmulatorHost('192.168.1.5:8081', 'android')).toBe('192.168.1.5');
  });

  it('usa 10.0.2.2 en el emulador de Android cuando Expo corre en localhost', () => {
    expect(getEmulatorHost('localhost:8081', 'android')).toBe('10.0.2.2');
    expect(getEmulatorHost('127.0.0.1:8081', 'android')).toBe('10.0.2.2');
  });

  it('usa localhost en la web o si Expo no informa la dirección', () => {
    expect(getEmulatorHost('localhost:8081', 'web')).toBe('localhost');
    expect(getEmulatorHost(undefined, 'web')).toBe('localhost');
  });
});
