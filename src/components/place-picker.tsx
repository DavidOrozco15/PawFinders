import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { LocationSheet, type LocationReason } from '@/components/location-sheet';
import { PlaceMap } from '@/components/place-map';
import { PlaceSearch } from '@/components/place-search';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import {
  BUCARAMANGA,
  describeCoords,
  getCurrentCoords,
  isLocationAllowed,
  type Coords,
} from '@/lib/location';
import { getDistance } from '@/lib/nearby';
import type { FoundPlace } from '@/lib/place-search';
import { getSaveErrorMessage } from '@/lib/saving';

export type Place = {
  location: Coords | null;
  place: string;
  /** La persona escribió el lugar, así que el mapa ya no lo cambia. */
  placeEdited: boolean;
};

type PlacePickerProps = {
  value: Place;
  onChange: (changes: Partial<Place>) => void;
  /** Lugar que encontró el teléfono. No debe reemplazar lo que la persona haya escrito. */
  onSuggestPlace: (place: string) => void;
  /** Dónde abre el mapa mientras no haya un punto marcado. Sin esto, muestra toda la ciudad. */
  start?: Coords;
  mapLabel: string;
  hint: string;
  /** Para qué se pide la ubicación. */
  reason?: LocationReason;
  getTextError: (place: string) => string | null;
};

/** Unos 5 metros. Al abrir, el mapa avisa su centro aunque nadie lo haya movido. */
const MIN_MOVE = 0.00005;

/** Metros que se puede ajustar el punto sin que deje de ser el lugar elegido de la lista. */
const NEAR_CHOSEN = 300;

const isSamePlace = (a: Coords, b: Coords) =>
  Math.abs(a.latitude - b.latitude) < MIN_MOVE && Math.abs(a.longitude - b.longitude) < MIN_MOVE;

/** Buscador, mapa para marcar un punto y campo para nombrarlo. */
export function PlacePicker({
  value,
  onChange,
  onSuggestPlace,
  start,
  mapLabel,
  hint,
  reason,
  getTextError,
}: PlacePickerProps) {
  const [target, setTarget] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const lastLookup = useRef(0);
  const chosen = useRef<FoundPlace | null>(null);

  const mark = async (location: Coords) => {
    if (isSamePlace(location, value.location ?? start ?? BUCARAMANGA)) return;
    const last = chosen.current;
    const left =
      last !== null &&
      last.name === value.place &&
      getDistance(last.coords, location) > NEAR_CHOSEN;
    // El nombre elegido de la lista ya no describe el punto.
    if (left) chosen.current = null;
    onChange(left ? { location, place: '', placeEdited: false } : { location });
    if (value.placeEdited && !left) return;
    const lookup = ++lastLookup.current;
    const place = await describeCoords(location);
    // Si el mapa se movió otra vez, manda la respuesta más nueva.
    if (lookup === lastLookup.current) onSuggestPlace(place ?? '');
  };

  const choose = (found: FoundPlace) => {
    // Descarta el nombre que el teléfono esté buscando para otro punto.
    lastLookup.current += 1;
    chosen.current = found;
    setLocationError(null);
    setTarget(found.coords);
    onChange({ location: found.coords, place: found.name, placeEdited: true });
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

  return (
    <>
      <PlaceSearch onSelect={choose} />
      <View style={styles.mapFrame}>
        <PlaceMap
          initial={value.location ?? start ?? BUCARAMANGA}
          close={Boolean(value.location ?? start)}
          target={target}
          onMove={mark}
          label={mapLabel}
          style={styles.map}
        />
        <Text pointerEvents="none" style={styles.mapHint}>
          {hint}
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
        value={value.place}
        onChangeText={(place) => onChange({ place, placeEdited: place !== '' })}
        maxLength={100}
        autoCapitalize="sentences"
        placeholder="Cerca del Parque San Pío, Cabecera"
        error={getTextError(value.place)}
      />

      <LocationSheet
        visible={askOpen}
        reason={reason}
        onClose={() => setAskOpen(false)}
        onAllowed={locate}
      />
    </>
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
});
