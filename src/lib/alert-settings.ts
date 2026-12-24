import {
  collection,
  doc,
  GeoPoint,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type WriteBatch,
} from 'firebase/firestore';

import { DEFAULT_KM, getCell, getDistance } from '../../functions/zone.js';

import { db } from './firebase';
import type { Coords } from './location';
import { requireNetwork } from './network';
import type { Species } from './pets';
import { withDeadline } from './saving';
import { useWatched, type Watched } from './use-watched';

/**
 * Zona donde la persona quiere enterarse. `ubicacion` es la última que conoció la app y `zona`, un
 * punto que eligió.
 */
export type AlertZone = {
  source: 'ubicacion' | 'zona';
  location: Coords;
  /** Nombre de la zona elegida. Vacío si es la ubicación. */
  place: string;
};

/** NOT-03. Los avisos sobre la mascota propia llegan siempre, así que no están aquí. */
export type AlertChoices = {
  km: number;
  species: Species[];
  sightings: boolean;
  reunions: boolean;
  quiet: boolean;
};

export type AlertSettings = AlertChoices & {
  /** `null`: no quiere avisos de mascotas perdidas cerca. */
  zone: AlertZone | null;
  /** Autorización con la que se guardó la zona. */
  zoneConsentId: string | null;
};

export const defaultAlertSettings: AlertSettings = {
  zone: null,
  zoneConsentId: null,
  km: DEFAULT_KM,
  species: ['perro', 'gato', 'otra'],
  sightings: true,
  reunions: true,
  quiet: true,
};

const getSettingsRef = (uid: string) => doc(db, 'alertSettings', uid);
const getConsentRef = (uid: string, id: string) => doc(db, 'users', uid, 'zoneConsents', id);

function readSettings(data: DocumentData | undefined): AlertSettings {
  if (!data) return defaultAlertSettings;
  const { source, location, place, km, species, sightings, reunions, quiet, zoneConsentId } = data;
  return {
    zone: source && {
      source,
      location: { latitude: location.latitude, longitude: location.longitude },
      place,
    },
    zoneConsentId,
    km,
    species,
    sightings,
    reunions,
    quiet,
  };
}

function writeSettings({ zone, zoneConsentId, ...choices }: AlertSettings) {
  return {
    ...choices,
    source: zone?.source ?? null,
    location: zone && new GeoPoint(zone.location.latitude, zone.location.longitude),
    cell: zone && getCell(zone.location),
    place: zone?.place ?? '',
    zoneConsentId,
    updatedAt: serverTimestamp(),
  };
}

export const watchAlertSettings = (
  uid: string,
  onChange: (state: Watched<AlertSettings>) => void,
) =>
  onSnapshot(
    getSettingsRef(uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, que falten aquí no prueba que no los haya cambiado.
      if (!snapshot.exists() && snapshot.metadata.fromCache) onChange({ failed: true });
      else onChange({ data: readSettings(snapshot.data()), failed: false });
    },
    () => onChange({ failed: true }),
  );

export const useAlertSettings = () => useWatched(watchAlertSettings);

export async function saveAlertChoices(
  uid: string,
  settings: AlertSettings,
  changes: Partial<AlertChoices>,
) {
  await requireNetwork();
  await withDeadline(setDoc(getSettingsRef(uid), writeSettings({ ...settings, ...changes })));
}

/** Sube si cambian los textos con los que se autoriza guardar una zona. */
const CONSENT_VERSION = 1;

export const getZoneConsentText = (source: AlertZone['source']) =>
  source === 'ubicacion'
    ? 'Autorizo guardar mi última ubicación, aproximada a unos 100 metros, para avisarme de mascotas perdidas cerca. Se actualiza solo con la app abierta y nadie más la ve.'
    : 'Autorizo guardar esta zona, aproximada a unos 100 metros, para avisarme de mascotas perdidas cerca. Nadie más la ve.';

/** Unos 100 metros: alcanza para avisar y no señala una casa. */
const blur = ({ latitude, longitude }: Coords): Coords => ({
  latitude: Math.round(latitude * 1000) / 1000,
  longitude: Math.round(longitude * 1000) / 1000,
});

function withdrawConsent(batch: WriteBatch, uid: string, { zoneConsentId }: AlertSettings) {
  if (zoneConsentId) {
    batch.update(getConsentRef(uid, zoneConsentId), { withdrawnAt: serverTimestamp() });
  }
}

/** NOT-01 y PRI-02: guarda la zona junto con la autorización. La anterior queda retirada. */
export async function saveAlertZone(uid: string, settings: AlertSettings, zone: AlertZone) {
  await requireNetwork();
  const batch = writeBatch(db);
  const consent = doc(collection(db, 'users', uid, 'zoneConsents'));
  batch.set(consent, {
    version: CONSENT_VERSION,
    text: getZoneConsentText(zone.source),
    acceptedAt: serverTimestamp(),
    withdrawnAt: null,
  });
  withdrawConsent(batch, uid, settings);
  const next = {
    ...settings,
    zone: { ...zone, location: blur(zone.location) },
    zoneConsentId: consent.id,
  };
  batch.set(getSettingsRef(uid), writeSettings(next));
  await withDeadline(batch.commit());
}

/** PRI-02: borra la zona guardada y anota cuándo se retiró el permiso. */
export async function removeAlertZone(uid: string, settings: AlertSettings) {
  await requireNetwork();
  const batch = writeBatch(db);
  withdrawConsent(batch, uid, settings);
  batch.set(getSettingsRef(uid), writeSettings({ ...settings, zone: null, zoneConsentId: null }));
  await withDeadline(batch.commit());
}

/** Metros que la persona debe moverse para actualizar su zona. */
const MIN_MOVE = 300;

/** Actualiza la última ubicación conocida. Si falla, se intenta la próxima vez que se mueva. */
export async function moveAlertZone(uid: string, zone: AlertZone, coords: Coords) {
  if (zone.source !== 'ubicacion' || getDistance(zone.location, coords) < MIN_MOVE) return;
  const location = blur(coords);
  await updateDoc(getSettingsRef(uid), {
    location: new GeoPoint(location.latitude, location.longitude),
    cell: getCell(location),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}
