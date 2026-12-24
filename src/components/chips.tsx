import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FieldError } from '@/components/field-error';
import { colors, fonts, radius } from '@/constants/theme';

type ChipsProps<T> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  /** Tocar la opción marcada la quita. */
  onChange: (value: T | null) => void;
  error?: string | null;
};

export function Chips<T extends string | boolean>({
  label,
  options,
  value,
  onChange,
  error,
}: ChipsProps<T>) {
  return (
    <View style={styles.group}>
      <Text style={styles.title}>{label}</Text>
      <View style={styles.row}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.label}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${option.label}`}
              accessibilityState={{ selected }}
              aria-pressed={selected}
              onPress={() => onChange(selected ? null : option.value)}
              style={[styles.chip, selected && styles.chipSelected]}>
              <Text style={[styles.text, selected && styles.textSelected]}>{option.label}</Text>
            </Pressable>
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
