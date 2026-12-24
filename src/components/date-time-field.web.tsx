import { StyleSheet, Text, View } from 'react-native';

import type { DateTimeFieldProps } from '@/components/date-time-field';
import { colors, fonts, radius } from '@/constants/theme';

const pad = (value: number) => String(value).padStart(2, '0');
const toDateText = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const toTimeText = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** Versión para el navegador, con sus propios selectores. */
export function DateTimeField({ label, mode, value, onChange }: DateTimeFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <input
        aria-label={label}
        type={mode}
        value={mode === 'date' ? toDateText(value) : toTimeText(value)}
        max={mode === 'date' ? toDateText(new Date()) : undefined}
        onChange={(event) => {
          const text = event.currentTarget.value;
          if (!text) return;
          onChange(
            new Date(
              mode === 'date' ? `${text}T${toTimeText(value)}` : `${toDateText(value)}T${text}`,
            ),
          );
        }}
        style={inputStyle}
      />
    </View>
  );
}

const inputStyle = {
  minHeight: 56,
  padding: '0 16px',
  boxSizing: 'border-box',
  border: `1.5px solid ${colors.bordeCampo}`,
  borderRadius: radius.boton,
  fontFamily: fonts.textoSemi,
  fontSize: 16,
  color: colors.tinta,
} as const;

const styles = StyleSheet.create({
  field: { flex: 1, gap: 6 },
  label: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
});
