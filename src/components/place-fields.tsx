import { StyleSheet, View } from 'react-native';

import { DateTimeField } from '@/components/date-time-field';
import { FieldError } from '@/components/field-error';
import { PlacePicker, type Place } from '@/components/place-picker';
import { spacing } from '@/constants/theme';
import { getPublicTextError } from '@/lib/validation';

export type LastSeen = Place & { lostAt: number };

type PlaceFieldsProps = {
  value: LastSeen;
  onChange: (changes: Partial<LastSeen>) => void;
  /** Lugar que encontró el teléfono. No debe reemplazar lo que la persona haya escrito. */
  onSuggestPlace: (place: string) => void;
};

const isFuture = ({ lostAt }: Pick<LastSeen, 'lostAt'>) => lostAt > Date.now();

/** El reloj avanza mientras la pantalla está abierta: revisa al dibujar y al seguir. */
export const isPlaceReady = ({ location, place, lostAt }: LastSeen) =>
  location !== null && !getPublicTextError(place) && !isFuture({ lostAt });

/** Último lugar, día y hora, al publicar y al editar. */
export function PlaceFields({ value, onChange, onSuggestPlace }: PlaceFieldsProps) {
  const lostAt = new Date(value.lostAt);
  return (
    <>
      <PlacePicker
        value={value}
        onChange={onChange}
        onSuggestPlace={onSuggestPlace}
        mapLabel="Mapa para marcar el último lugar"
        hint="Mueve el mapa hasta el último lugar donde la viste."
        getTextError={getPublicTextError}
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
    </>
  );
}

const styles = StyleSheet.create({
  whenGroup: { gap: spacing.xs },
  when: { flexDirection: 'row', gap: spacing.sm },
});
