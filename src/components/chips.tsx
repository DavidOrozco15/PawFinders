import { StyleSheet, Text, View } from 'react-native';

import { FieldError } from '@/components/field-error';
import { Press } from '@/components/press';
import { colors, fonts, radius } from '@/constants/theme';

type ChipsProps<T> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  /** Tocar la opción marcada la quita. */
  onChange: (value: T | null) => void;
  error?: string | null;
  /** Siempre queda una opción marcada. */
  required?: boolean;
};

export function Chips<T extends string | boolean>({
  label,
  options,
  value,
  onChange,
  error,
  required = false,
}: ChipsProps<T>) {
  return (
    <View style={styles.group}>
      <Text style={styles.title}>{label}</Text>
      <View style={styles.row}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Press
              key={option.label}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${option.label}`}
              accessibilityState={{ selected }}
              aria-pressed={selected}
              onPress={() => {
                if (!selected) onChange(option.value);
                else if (!required) onChange(null);
              }}
              style={[styles.chip, selected && styles.chipSelected]}>
              <Text style={[styles.text, selected && styles.textSelected]}>{option.label}</Text>
            </Press>
          );
        })}
      </View>
      {error ? <FieldError>{error}</FieldError> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  title: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radius.boton,
    borderWidth: 1.5,
    borderColor: colors.bordeCampo,
    backgroundColor: colors.blanco,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.verdeProfundo, borderColor: colors.verdeProfundo },
  text: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  textSelected: { color: colors.blanco },
});
