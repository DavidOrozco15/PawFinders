import { Redirect, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { DateTimeField } from '@/components/date-time-field';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { LocationSheet } from '@/components/location-sheet';
import { PlaceMap } from '@/components/place-map';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import {
  BUCARAMANGA,
  describeCoords,
  getCurrentCoords,
  isLocationAllowed,
  type Coords,
} from '@/lib/location';
import { suggestPlace, updateDraft, usePostDraft } from '@/lib/post-draft';
import { getSaveErrorMessage } from '@/lib/saving';
import { getPublicTextError } from '@/lib/validation';

/** Unos 5 metros. Al abrir, el mapa avisa su centro aunque nadie lo haya movido. */
const MIN_MOVE = 0.00005;

const isSamePlace = (a: Coords, b: Coords) =>
  Math.abs(a.latitude - b.latitude) < MIN_MOVE && Math.abs(a.longitude - b.longitude) < MIN_MOVE;

/** PUB-02, paso 2: último lugar, día y hora. */
export default function LugarScreen() {
  const router = useRouter();
  const { loaded, draft } = usePostDraft();
  const [target, setTarget] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const lastLookup = useRef(0);
  if (!draft) return loaded ? <Redirect href="/publicar/mascota" /> : null;

  const lostAt = new Date(draft.lostAt);
  const placeError = getPublicTextError(draft.place);
  // El reloj avanza mientras la pantalla está abierta: se compara al dibujar y al seguir.
  const isFuture = () => draft.lostAt > Date.now();
  const missingPlace = submitted && !draft.location;

  const mark = async (location: Coords) => {
    if (isSamePlace(location, draft.location ?? BUCARAMANGA)) return;
    updateDraft({ location });
    if (draft.placeEdited) return;
    const lookup = ++lastLookup.current;
    const place = await describeCoords(location);
    // Si el mapa se movió otra vez, manda la respuesta más nueva.
    if (lookup === lastLookup.current) suggestPlace(place ?? '');
  };

  const locate = async () => {
    setAskOpen(false);
    setLocationError(null);
    setLocating(true);
    try {
      const coords = await getCurrentCoords();
      setTarget(coords);
      await mark(coords);
    } catch (cause) {
      setLocationError(getSaveErrorMessage(cause));
    } finally {
      setLocating(false);
    }
  };

  const submit = () => {
    setSubmitted(true);
    if (!draft.location || placeError || isFuture()) return;
    router.push('/publicar/detalles');
  };

  return (
    <AccountScreen
      title="¿Dónde se perdió?"
      back={{ onPress: () => router.back() }}
      step={{ current: 2, total: 3 }}
      footer={
        <>
          {missingPlace ? (
            <FieldError>Mueve el mapa hasta el último lugar donde la viste</FieldError>
          ) : null}
          <Button label="Usar este lugar" onPress={submit} />
        </>
      }>
      <View style={styles.mapFrame}>
        <PlaceMap
          initial={draft.location ?? BUCARAMANGA}
          close={draft.location !== null}
          target={target}
          onMove={mark}
          label="Mapa para marcar el último lugar"
          style={styles.map}
        />
        <Text pointerEvents="none" style={styles.mapHint}>
          Mueve el mapa hasta el último lugar donde la viste.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Usar mi ubicación"
          accessibilityState={{ busy: locating, disabled: locating }}
          disabled={locating}
          onPress={async () => {
            if (await isLocationAllowed()) await locate();
            else setAskOpen(true);
          }}
          style={styles.locate}>
          {locating ? (
            <ActivityIndicator color={colors.tinta} />
          ) : (
            <Icon name="ubicacion" size={20} />
          )}
          <Text style={styles.locateText}>{locating ? 'Buscándote…' : 'Usar mi ubicación'}</Text>
        </Pressable>
      </View>
      {locationError ? <FieldError>{locationError}</FieldError> : null}
      <TextField
        label="Barrio o punto de referencia"
        value={draft.place}
        onChangeText={(place) => updateDraft({ place, placeEdited: place !== '' })}
        maxLength={100}
        autoCapitalize="sentences"
        placeholder="Cerca del Parque San Pío, Cabecera"
        error={placeError}
      />
      <View style={styles.whenGroup}>
        <View style={styles.when}>
          <DateTimeField
            label="Día"
            mode="date"
            value={lostAt}
            onChange={(date) => updateDraft({ lostAt: date.getTime() })}
          />
          <DateTimeField
            label="Hora aproximada"
            mode="time"
            value={lostAt}
            onChange={(date) => updateDraft({ lostAt: date.getTime() })}
          />
        </View>
        {isFuture() ? <FieldError>Esa hora todavía no ha llegado</FieldError> : null}
      </View>

      <LocationSheet visible={askOpen} onClose={() => setAskOpen(false)} onAllowed={locate} />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  mapFrame: { height: 360, borderRadius: radius.bloque, overflow: 'hidden' },
  map: { flex: 1 },
  mapHint: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.boton,
    overflow: 'hidden',
    backgroundColor: colors.blanco,
    fontFamily: fonts.textoFuerte,
    fontSize: 15,
    lineHeight: 20,
    color: colors.tinta,
  },
  locate: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    gap: 8,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  locateText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  whenGroup: { gap: spacing.xs },
  when: { flexDirection: 'row', gap: spacing.sm },
});
