import * as Location from 'expo-location';

import { UserError } from './saving';

export type Coords = { latitude: number; longitude: number };

/** Centro de la ciudad, donde abre el mapa si no se sabe dónde está la persona. */
export const BUCARAMANGA: Coords = { latitude: 7.1193, longitude: -73.1227 };

const GPS_DEADLINE = 15_000;

export async function isLocationAllowed() {
  return (await Location.getForegroundPermissionsAsync()).granted;
}

export async function askForLocation() {
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

/** Lee el GPS una sola vez. Necesita el permiso de ubicación. */
export async function getCurrentCoords(): Promise<Coords> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), GPS_DEADLINE);
  });
  try {
    const position =
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        deadline,
      ])) ?? (await Location.getLastKnownPositionAsync());
    if (position) {
      const { latitude, longitude } = position.coords;
      return { latitude, longitude };
    }
  } catch {
    // Sigue al mensaje de abajo.
  } finally {
    clearTimeout(timer);
  }
  throw new UserError(
    'No pudimos encontrar tu ubicación. Revisa que esté encendida en el teléfono o mueve el mapa.',
  );
}

/**
 * Barrio y ciudad de un punto, o `null` si no se saben. Usa el buscador gratuito del
 * teléfono, que en Android solo responde con el permiso de ubicación.
 */
export async function describeCoords(coords: Coords): Promise<string | null> {
  try {
    if (!(await isLocationAllowed())) return null;
    const [address] = await Location.reverseGeocodeAsync(coords);
    if (!address) return null;
    const { district, street, city } = address;
    return [district ?? street, city].filter(Boolean).join(', ') || null;
  } catch {
    return null;
  }
}
