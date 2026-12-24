import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import { BUCARAMANGA, isLocationAllowed, type Coords } from './location';

/** Lugar que se puede elegir de la lista. */
export type FoundPlace = { id: string; name: string; detail: string; coords: Coords };

/**
 * Buscador gratuito y sin clave, con datos de OpenStreetMap. El servidor público es para pruebas y
 * poco uso: antes del lanzamiento hay que instalar uno propio o cambiar de proveedor.
 */
const SEARCH_URL = 'https://photon.komoot.io/api/';
/** El servidor contesta en menos de un segundo o se queda sin contestar: conviene insistir. */
const DEADLINE = 3_000;
const ATTEMPTS = 3;
const MAX_PLACES = 5;
export const MIN_LETTERS = 3;
/** Espera a que la persona deje de escribir. */
const TYPING_DELAY = 450;

/** Bucaramanga, Floridablanca, Girón y Piedecuesta. */
const AREA = { west: -73.35, south: 6.85, east: -72.9, north: 7.3 };

const isInArea = ({ latitude, longitude }: Coords) =>
  latitude >= AREA.south &&
  latitude <= AREA.north &&
  longitude >= AREA.west &&
  longitude <= AREA.east;

type Feature = {
  properties: Partial<
    Record<'name' | 'street' | 'housenumber' | 'locality' | 'district' | 'city', string>
  > & { osm_type?: string; osm_id?: number };
  geometry: { coordinates: [longitude: number, latitude: number] };
};

function readPlace({ properties, geometry }: Feature): FoundPlace | null {
  const { street, housenumber, locality, district, city } = properties;
  const address = [street, housenumber].filter(Boolean).join(' ');
  const name = properties.name ?? address;
  if (!name) return null;
  const parts = [address, locality ?? district, city].filter((part) => part && part !== name);
  const [longitude, latitude] = geometry.coordinates;
  return {
    id: `${properties.osm_type}${properties.osm_id}`,
    name: name.slice(0, 100),
    detail: [...new Set(parts)].join(', '),
    coords: { latitude, longitude },
  };
}

/** Pide la lista y, si nadie contesta a tiempo, lo intenta otra vez. */
async function request(url: string, signal: AbortSignal, attempts = ATTEMPTS): Promise<Response> {
  const controller = new AbortController();
  const stop = () => controller.abort();
  const deadline = setTimeout(stop, DEADLINE);
  signal.addEventListener('abort', stop);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (cause) {
    if (signal.aborted || attempts <= 1) throw cause;
  } finally {
    clearTimeout(deadline);
    signal.removeEventListener('abort', stop);
  }
  return request(url, signal, attempts - 1);
}

/** Un mismo sitio puede estar varias veces en el mapa, como los dos lados de una estación. */
const isFirst = ({ name, detail }: FoundPlace, index: number, places: FoundPlace[]) =>
  places.findIndex((other) => other.name === name && other.detail === detail) === index;

async function searchOpenMap(text: string, signal: AbortSignal): Promise<FoundPlace[]> {
  // Solo se envía lo escrito: el punto de referencia es el centro de la ciudad, no la persona.
  const query = new URLSearchParams({
    q: text,
    lat: String(BUCARAMANGA.latitude),
    lon: String(BUCARAMANGA.longitude),
    bbox: [AREA.west, AREA.south, AREA.east, AREA.north].join(','),
    limit: String(MAX_PLACES),
    lang: 'default',
  });
  const response = await request(`${SEARCH_URL}?${query}`, signal);
  if (!response.ok) throw new Error(`Buscador de lugares: ${response.status}`);
  const { features } = (await response.json()) as { features: Feature[] };
  const places = features.map(readPlace).filter((place) => place !== null);
  return places.filter(({ coords }) => isInArea(coords)).filter(isFirst);
}

/** "Calle 48 # 27-30": el mapa abierto casi nunca tiene el número de cada casa. */
const isAddress = (text: string) => /\d.*[#-]\s*\d/.test(text);

/** Buscador del teléfono: gratuito, pero solo da un punto y en Android necesita el permiso. */
async function searchPhone(text: string): Promise<FoundPlace[]> {
  try {
    if (!(await isLocationAllowed())) return [];
    const [found] = await Location.geocodeAsync(`${text}, Bucaramanga, Santander, Colombia`);
    if (!found) return [];
    const coords = { latitude: found.latitude, longitude: found.longitude };
    if (!isInArea(coords)) return [];
    return [
      {
        id: 'telefono',
        name: text.slice(0, 100),
        detail: 'Lugar aproximado. Revisa el punto en el mapa.',
        coords,
      },
    ];
  } catch {
    return [];
  }
}

/** Lugares del área metropolitana que coinciden con lo escrito. Falla si no hay conexión. */
export async function searchPlaces(text: string, signal: AbortSignal): Promise<FoundPlace[]> {
  let places: FoundPlace[] = [];
  let failure: unknown = null;
  try {
    places = await searchOpenMap(text, signal);
  } catch (cause) {
    if (signal.aborted) throw cause;
    failure = cause;
  }
  if (places.length === 0 || isAddress(text)) {
    places = [...(await searchPhone(text)), ...places].slice(0, MAX_PLACES);
  }
  if (failure && places.length === 0) throw failure;
  return places;
}

type Search = { text: string; places?: FoundPlace[]; failed: boolean };

/** Busca mientras la persona escribe. `places` falta mientras llega la respuesta. */
export function usePlaceSearch(input: string) {
  const text = input.trim();
  const active = text.length >= MIN_LETTERS;
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState<Search | null>(null);

  useEffect(() => {
    if (!active) return;
    let current = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const places = await searchPlaces(text, controller.signal);
        if (current) setSaved({ text, places, failed: false });
      } catch {
        if (current) setSaved({ text, failed: true });
      }
    }, TYPING_DELAY);
    return () => {
      current = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, active, attempt]);

  const answer = active && saved?.text === text ? saved : null;
  return {
    active,
    places: answer?.places,
    failed: answer?.failed ?? false,
    retry: () => {
      setSaved(null);
      setAttempt((count) => count + 1);
    },
  };
}
