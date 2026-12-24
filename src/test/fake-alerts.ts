import type {
  AlertChoices,
  AlertSettings,
  AlertZone,
  watchAlertSettings,
} from '@/lib/alert-settings';
import type { NearAlert } from '@/lib/near-alerts';
import type { Watched } from '@/lib/use-watched';

const { defaultAlertSettings, getZoneConsentText } =
  jest.requireActual<typeof import('@/lib/alert-settings')>('@/lib/alert-settings');
const { useWatched } = jest.requireActual<typeof import('@/lib/use-watched')>('@/lib/use-watched');

let settings: AlertSettings = defaultAlertSettings;
let near: NearAlert[] = [];
const listeners = new Set<() => void>();
const send = () => listeners.forEach((listener) => listener());
const listen = (listener: () => void) => {
  listener();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Reemplaza los ajustes y los avisos de cercanía en las pruebas de pantallas, con datos en memoria. */
export const fakeAlerts = {
  getSettings: () => settings,
  setSettings(changes: Partial<AlertSettings>) {
    settings = { ...settings, ...changes };
    send();
  },
  setNear(next: NearAlert[]) {
    near = next;
    send();
  },
  reset() {
    listeners.clear();
    settings = defaultAlertSettings;
    near = [];
  },
};

/** Misu se perdió a 900 metros de la zona de Ana. */
export const misuAlert: NearAlert = {
  postId: 'misu',
  ownerId: 'eva',
  petName: 'Misu',
  species: 'gato',
  sex: 'hembra',
  breed: 'Criolla',
  color: 'Gris',
  photoPath: 'posts/eva/misu/1.jpg',
  distance: 912,
  createdAt: new Date(Date.now() - 60_000),
  openedAt: null,
  homeAt: null,
};

const watch: typeof watchAlertSettings = (_, onChange) =>
  listen(() => onChange({ data: settings, failed: false }));

export const fakeSettingsModule = {
  defaultAlertSettings,
  getZoneConsentText,
  watchAlertSettings: watch,
  useAlertSettings: () => useWatched(watch),
  saveAlertChoices: jest.fn(async (_: string, __: AlertSettings, changes: Partial<AlertChoices>) =>
    fakeAlerts.setSettings(changes),
  ),
  saveAlertZone: jest.fn(async (_: string, __: AlertSettings, zone: AlertZone) =>
    fakeAlerts.setSettings({ zone, zoneConsentId: 'uno' }),
  ),
  removeAlertZone: jest.fn(async () => fakeAlerts.setSettings({ zone: null, zoneConsentId: null })),
  moveAlertZone: jest.fn(async () => {}),
};

export const fakeNearModule = {
  watchNearAlerts: (_: string, onChange: (state: Watched<NearAlert[]>) => void) =>
    listen(() => onChange({ data: near, failed: false })),
  markNearAlert: jest.fn(async (_: string, postId: string) =>
    fakeAlerts.setNear(
      near.map((alert) => (alert.postId === postId ? { ...alert, openedAt: new Date() } : alert)),
    ),
  ),
};
