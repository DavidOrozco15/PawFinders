import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { FieldError } from '@/components/field-error';
import { LoadState } from '@/components/load-state';
import { LocationSheet } from '@/components/location-sheet';
import { PermissionCard } from '@/components/permission-card';
import { PlacePicker, type Place } from '@/components/place-picker';
import { Tip } from '@/components/tip';
import { colors, fonts } from '@/constants/theme';
import {
  getZonePermission,
  saveAlertZone,
  useAlertSettings,
  type AlertSettings,
  type AlertZone,
} from '@/lib/alert-settings';
import { getCurrentCoords, isLocationAllowed } from '@/lib/location';
import { useSession } from '@/lib/session';
import { useAction } from '@/lib/use-action';

const sources = [
  { value: 'ubicacion', label: 'Donde yo esté' },
  { value: 'zona', label: 'Una zona fija' },
] as const;

/** NOT-01: cerca de dónde quiere enterarse la persona, con su autorización (PRI-02). */
export default function ZonaAvisosScreen() {
  const router = useRouter();
  const { data: settings, failed } = useAlertSettings();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/ajustar-avisos'));
  if (settings) return <ZoneForm settings={settings} onClose={close} />;
  return (
    <AccountScreen title="Tu zona de avisos" back={{ onPress: close }}>
      <LoadState failed={failed} />
    </AccountScreen>
  );
}

function ZoneForm({ settings, onClose }: { settings: AlertSettings; onClose: () => void }) {
  const uid = useSession().user?.uid ?? '';
  const { busy, error, run } = useAction();
  const saved = settings.zone;
  const [source, setSource] = useState<AlertZone['source']>(saved?.source ?? 'ubicacion');
  const [askOpen, setAskOpen] = useState(false);
  const [missing, setMissing] = useState(false);
  const [place, setPlace] = useState<Place>(() =>
    saved?.source === 'zona'
      ? { location: saved.location, place: saved.place, placeEdited: saved.place !== '' }
      : { location: null, place: '', placeEdited: false },
  );

  const permission = getZonePermission(source);

  const save = async (zone: () => Promise<AlertZone>) => {
    if (await run(async () => saveAlertZone(uid, settings, await zone()))) onClose();
  };
  const saveCurrent = () => {
    setAskOpen(false);
    return save(async () => ({
      source: 'ubicacion',
      location: await getCurrentCoords(),
      place: '',
    }));
  };
  const submit = async () => {
    if (source === 'ubicacion') {
      if (await isLocationAllowed()) await saveCurrent();
      else setAskOpen(true);
      return;
    }
    const { location } = place;
    setMissing(!location);
    if (location) await save(async () => ({ source, location, place: place.place.trim() }));
  };

  return (
    <AccountScreen
      title="Tu zona de avisos"
      back={{ onPress: onClose }}
      footer={
        <>
          <PermissionCard
            title={
              source === 'ubicacion'
                ? 'Tu permiso para guardar tu ubicación'
                : 'Tu permiso para guardar esta zona'
            }
            icon="escudo"
            points={permission.points}>
            <Text style={styles.accept}>Al tocar el botón aceptas esto: “{permission.label}”.</Text>
          </PermissionCard>
          {missing ? <FieldError>Falta marcar la zona en el mapa</FieldError> : null}
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Autorizar y avisarme" loading={busy} onPress={submit} />
        </>
      }>
      <Chips
        label="Avisarme de las que se pierdan cerca de"
        required
        options={sources}
        value={source}
        onChange={(value) => value && setSource(value)}
      />
      {source === 'ubicacion' ? (
        <Tip icon="ubicacion" color={colors.turquesaClaro}>
          Usamos la última ubicación que la app conoció. Si viajas y no la abres, la zona no cambia.
        </Tip>
      ) : (
        <PlacePicker
          value={place}
          onChange={(changes) => {
            setMissing(false);
            setPlace((current) => ({ ...current, ...changes }));
          }}
          onSuggestPlace={(name) =>
            setPlace((current) => (current.placeEdited ? current : { ...current, place: name }))
          }
          mapLabel="Mapa para marcar la zona de avisos"
          hint="Mueve el mapa hasta tu barrio"
          getTextError={() => null}
        />
      )}
      <LocationSheet
        visible={askOpen}
        reason="zona"
        onClose={() => {
          setAskOpen(false);
          setSource('zona');
        }}
        onAllowed={saveCurrent}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  accept: {
    paddingVertical: 4,
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 21,
    color: colors.tinta,
  },
});
