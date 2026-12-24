import { getZonePermission } from '../alert-settings';
import { claimPermission } from '../claim-text';
import { consents, dataPermission } from '../consents';
import { getFinderPermission, getSharePermission } from '../notice-text';
import { getPermissionText } from '../permission';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../firebase', () => ({ db: {}, auth: {} }));

/** Límite de `text` en `firebase/firestore.rules`. */
const MAX_TEXT = 1000;
const longName = 'M'.repeat(80);

it.each([
  ['datos', dataPermission],
  ['aviso', getFinderPermission(longName)],
  ['reclamo', claimPermission],
  ['número', getSharePermission(longName, 'reclamo', true)],
  ['ubicación', getZonePermission('ubicacion')],
  ['zona', getZonePermission('zona')],
])('la prueba del permiso de %s guarda todo lo que se leyó y cabe en las reglas', (_, given) => {
  const text = getPermissionText(given);
  expect(text.length).toBeLessThanOrEqual(MAX_TEXT);
  expect(text).toContain(given.label);
  for (const point of given.points) expect(text).toContain(`${point.title}: ${point.text}`);
});

it('la casilla del registro es la frase que queda guardada', () => {
  expect(consents.datos.text.startsWith(consents.datos.label)).toBe(true);
});
