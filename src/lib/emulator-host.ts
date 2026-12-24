/**
 * Dirección del computador donde corren los emuladores, vista desde el teléfono.
 *
 * Expo entrega `hostUri` como "192.168.1.5:8081": es el mismo computador, así que
 * sirve tanto en un teléfono real como en el emulador de Android.
 */
export function getEmulatorHost(hostUri: string | undefined, platform: string): string {
  const host = hostUri?.split(':')[0];
  const isLocal = !host || host === 'localhost' || host === '127.0.0.1';
  if (!isLocal) return host;
  // Dentro del emulador de Android, "localhost" es el propio emulador.
  return platform === 'android' ? '10.0.2.2' : 'localhost';
}
