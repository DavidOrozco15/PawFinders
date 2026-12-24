import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { getDistance } from '../../functions/zone.js';
import { emulators } from '../../firebase.json';

import { getEmulatorHost } from './emulator-host';
import type { Coords } from './location';

/** Metros que debe moverse el teléfono para anotarlo otra vez. */
const MIN_MOVE = 300;

let saved: Coords | null = null;

/**
 * Solo al programar: anota en los emuladores del computador dónde está el teléfono, para que
 * `npm run demo` ponga cerca las mascotas de prueba. La app publicada nunca lo hace.
 */
export function rememberTestPosition(coords: Coords) {
  if (!__DEV__ || process.env.NODE_ENV === 'test') return;
  if (saved && getDistance(saved, coords) < MIN_MOVE) return;
  saved = coords;
  const host = getEmulatorHost(Constants.expoConfig?.hostUri, Platform.OS);
  const { latitude, longitude } = coords;
  fetch(
    `http://${host}:${emulators.firestore.port}/v1/projects/demo-pawfinders/databases/(default)/documents/pruebas/telefono`,
    {
      method: 'PATCH',
      // Solo los emuladores aceptan esta clave.
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: { location: { geoPointValue: { latitude, longitude } } },
      }),
    },
  )
    .then((response) => {
      if (!response.ok) saved = null;
    })
    .catch(() => {
      // Con los emuladores apagados, se intenta con la próxima ubicación.
      saved = null;
    });
}
