import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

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
import type { PostDraft } from '@/lib/post-draft';
import { getSaveErrorMessage } from '@/lib/saving';
import { getPublicTextError } from '@/lib/validation';

export type LastSeen = Pick<PostDraft, 'location' | 'place' | 'placeEdited' | 'lostAt'>;

type PlaceFieldsProps = {
  value: LastSeen;
  onChange: (changes: Partial<LastSeen>) => void;
  /** Lugar que encontró el teléfono. No debe reemplazar lo que la persona haya escrito. */
  onSuggestPlace: (place: string) => void;
};

/** Unos 5 metros. Al abrir, el mapa avisa su centro aunque nadie lo haya movido. */
const MIN_MOVE = 0.00005;

const isSamePlace = (a: Coords, b: Coords) =>
  Math.abs(a.latitude - b.latitude) < MIN_MOVE && Math.abs(a.longitude - b.longitude) < MIN_MOVE;

const isFuture = ({ lostAt }: Pick<LastSeen, 'lostAt'>) => lostAt > Date.now();

/** El reloj avanza mientras la pantalla está abierta: revisa al dibujar y al seguir. */
export const isPlaceReady = ({ location, place, lostAt }: LastSeen) =>
  location !== null && !getPublicTextError(place) && !isFuture({ lostAt });

/** Último lugar, día y hora, al publicar y al editar. */
export function PlaceFields({ value, onChange, onSuggestPlace }: PlaceFieldsProps) {
  const [target, setTarget] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const lastLookup = useRef(0);
  const lostAt = new Date(value.lostAt);

  const mark = async (location: Coords) => {
    if (isSamePlace(location, value.location ?? BUCARAMANGA)) return;
    onChange({ location });
    if (value.placeEdited) return;
    const lookup = ++lastLookup.current;
    const place = await describeCoords(location);
    // Si el mapa se movió otra vez, manda la respuesta más nueva.
    if (lookup === lastLookup.current) onSuggestPlace(place ?? '');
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
      <View style={styles.mapFrame}>
        <PlaceMap
          initial={value.location ?? BUCARAMANGA}
          close={value.location !== null}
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
        value={value.place}
        onChangeText={(place) => onChange({ place, placeEdited: place !== '' })}
        maxLength={100}
        autoCapitalize="sentences"
        placeholder="Cerca del Parque San Pío, Cabecera"
        error={getPublicTextError(value.place)}
      />
      <View style={styles.whenGroup}>
        <View style={styles.when}>
          <DateTimeField
            label="Día"
            mode="date"
            value={lostAt}
            onChange={(date) => onChange({ lostAt: date.getTime() })}
          />
          <DateTimeField
            label="Hora aproximada"
            mode="time"
            value={lostAt}
            onChange={(date) => onChange({ lostAt: date.getTime() })}
          />
        </View>
        {isFuture(value) ? <FieldError>Esa hora todavía no ha llegado</FieldError> : null}
      </View>

      <LocationSheet visible={askOpen} onClose={() => setAskOpen(false)} onAllowed={locate} />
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
  whenGroup: { gap: spacing.xs },
  when: { flexDirection: 'row', gap: spacing.sm },
});
