import * as Location from 'expo-location';

import { searchPlaces } from '@/lib/place-search';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  geocodeAsync: jest.fn(),
}));

const phone = jest.mocked(Location);
const fetchMock = jest.fn();
const { signal } = new AbortController();

const feature = (properties: object, longitude = -73.111, latitude = 7.117) => ({
  properties: { osm_type: 'W', osm_id: 1, ...properties },
  geometry: { coordinates: [longitude, latitude] },
});
const answer = (...features: object[]) =>
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ features }) });
const allow = (granted: boolean) =>
  phone.getForegroundPermissionsAsync.mockResolvedValue({ granted } as never);

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock;
  allow(true);
  phone.geocodeAsync.mockResolvedValue([]);
});

it('busca en el área metropolitana sin enviar dónde está la persona', async () => {
  answer(
    feature({ name: 'Parque San Pío', district: 'Cabecera', city: 'Bucaramanga' }),
    feature({ osm_id: 2, street: 'Calle 48', housenumber: '27', city: 'Bucaramanga' }),
    feature({ osm_id: 3, city: 'Bucaramanga' }),
    feature({ osm_id: 4, name: 'Parque lejano' }, -74.08, 4.6),
  );
  expect(await searchPlaces('san pio', signal)).toEqual([
    {
      id: 'W1',
      name: 'Parque San Pío',
      detail: 'Cabecera, Bucaramanga',
      coords: { latitude: 7.117, longitude: -73.111 },
    },
    expect.objectContaining({ id: 'W2', name: 'Calle 48 27', detail: 'Bucaramanga' }),
  ]);
  const { searchParams } = new URL(fetchMock.mock.calls[0][0]);
  expect(searchParams.get('q')).toBe('san pio');
  expect(searchParams.get('lat')).toBe('7.1193');
  expect(phone.geocodeAsync).not.toHaveBeenCalled();
});

it('completa una dirección con número con el buscador del teléfono', async () => {
  answer(feature({ name: 'Calle 48', city: 'Bucaramanga' }));
  phone.geocodeAsync.mockResolvedValue([{ latitude: 7.115, longitude: -73.112 }]);
  const places = await searchPlaces('Calle 48 # 27-30', signal);
  expect(places.map(({ name }) => name)).toEqual(['Calle 48 # 27-30', 'Calle 48']);
});

it('no usa un punto del teléfono fuera del área ni sin permiso', async () => {
  answer();
  phone.geocodeAsync.mockResolvedValue([{ latitude: 4.6, longitude: -74.08 }]);
  expect(await searchPlaces('Chapinero', signal)).toEqual([]);
  allow(false);
  phone.geocodeAsync.mockClear();
  expect(await searchPlaces('Chapinero', signal)).toEqual([]);
  expect(phone.geocodeAsync).not.toHaveBeenCalled();
});

it('insiste si nadie contesta y no repite un mismo sitio', async () => {
  answer(feature({ name: 'Cañaveral' }), feature({ osm_id: 2, name: 'Cañaveral' }));
  fetchMock.mockRejectedValueOnce(new Error('sin respuesta'));
  expect(await searchPlaces('Cañaveral', signal)).toHaveLength(1);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('deja de insistir si la persona sigue escribiendo', async () => {
  const controller = new AbortController();
  fetchMock.mockImplementation(async () => {
    controller.abort();
    throw new Error('cancelada');
  });
  await expect(searchPlaces('Caña', controller.signal)).rejects.toThrow('cancelada');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('avisa si el buscador no responde y el teléfono tampoco', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 503 });
  await expect(searchPlaces('Cabecera', signal)).rejects.toThrow('503');
});
