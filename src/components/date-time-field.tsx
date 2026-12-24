import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius } from '@/constants/theme';
import { describeDay, describeHour } from '@/lib/time-text';

export type DateTimeFieldProps = {
  label: string;
  mode: 'date' | 'time';
  value: Date;
  onChange: (value: Date) => void;
};

/** Día u hora de algo que ya pasó, con el selector del teléfono. */
export function DateTimeField({ label, mode, value, onChange }: DateTimeFieldProps) {
  const text = mode === 'date' ? describeDay(value) : describeHour(value);
  const maximumDate = mode === 'date' ? new Date() : undefined;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          mode={mode}
          display="compact"
          value={value}
          maximumDate={maximumDate}
          onValueChange={(_, date) => onChange(date)}
          accessibilityLabel={label}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${text}`}
          onPress={() =>
            DateTimePickerAndroid.open({
              mode,
              value,
              maximumDate,
              is24Hour: false,
              onValueChange: (_, date) => onChange(date),
            })
          }
          style={styles.input}>
          <Text style={styles.value}>{text}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, gap: 6 },
  label: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  input: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: colors.bordeCampo,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    justifyContent: 'center',
  },
  value: { fontFamily: fonts.textoSemi, fontSize: 16, color: colors.tinta },
});
