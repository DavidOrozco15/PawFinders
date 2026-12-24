import { miloMatch } from '@/test/fake-matches';
import { miloPost } from '@/test/fake-data';
import { luisNotice } from '@/test/fake-notices';
import { miloSighting } from '@/test/fake-sightings';

import { buildTrail, describeActivity, describeTrail, getHeading } from '../trail';

const start = { latitude: 7.12, longitude: -73.11 };
const move = (north: number, east: number) => ({
  latitude: start.latitude + north / 111_320,
  longitude: start.longitude + east / 110_460,
});
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

it('empieza donde se perdió y sigue por fecha, aunque las pistas lleguen en desorden', () => {
  const recent = { ...miloSighting, id: 'b', seenAt: minutesAgo(10) };
  const old = { ...miloSighting, id: 'a', seenAt: minutesAgo(300) };
  const trail = buildTrail(miloPost, [recent, old], [{ ...luisNotice, createdAt: minutesAgo(60) }]);
  expect(trail.map(({ id }) => id)).toEqual([
    'perdida',
    'pista-a',
    'aviso-reporte-milo_luis',
    'pista-b',
  ]);
});

it.each([
  [400, 100, 'norte'],
  [-400, 100, 'sur'],
  [100, 400, 'oriente'],
  [100, -400, 'occidente'],
  [50, 50, null],
])('%i m al norte y %i m al este es hacia el %s', (north, east, heading) => {
  expect(getHeading(start, move(north, east))).toBe(heading);
});

it('el título dice lo último que se sabe', () => {
  const describe = (changes: Partial<typeof miloSighting>) =>
    describeTrail(buildTrail(miloPost, [{ ...miloSighting, ...changes }], []), 'hembra');
  expect(describeTrail(buildTrail(miloPost, [], []), null)).toBe('Todavía no hay pistas');
  expect(describe({ direction: 'norte' })).toBe('Iba hacia el norte');
  expect(describe({ direction: 'quieta' })).toBe('Estaba quieta la última vez');
  expect(describe({ direction: null })).toBe('Se movió hacia el sur');
  expect(describe({ direction: null, location: miloPost.location })).toBe(
    'Sigue por la misma zona',
  );
  expect(describeTrail(buildTrail(miloPost, [], [luisNotice]), 'macho')).toBe(
    'Luis dice que lo tiene',
  );
});

it('resume los avisos y las pistas sin ver', () => {
  expect(describeActivity([], [])).toBeNull();
  expect(describeActivity([], [{ ...miloSighting, openedAt: new Date() }])).toBe('1 pista');
  expect(describeActivity([luisNotice], [miloSighting, miloSighting])).toBe(
    '1 aviso y 2 pistas, 3 sin ver',
  );
  const seen = { ...miloMatch, openedAt: new Date() };
  const dismissed = { ...miloMatch, dismissedAt: new Date() };
  expect(describeActivity([], [], [miloMatch, seen, dismissed])).toBe(
    '2 encontradas parecidas, 1 sin ver',
  );
  expect(describeActivity([], [], [dismissed])).toBeNull();
});
