import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '@/constants/theme';

type SwitchRowProps = {
  label: string;
  detail?: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
};

/** Fila que se prende o se apaga al tocarla. */
export function SwitchRow({ label, detail, value, disabled = false, onChange }: SwitchRowProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      aria-checked={value}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={[styles.thumb, value && styles.thumbOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    paddingVertical: 8,
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: { flex: 1, gap: 2 },
  label: { fontFamily: fonts.textoFuerte, fontSize: 16, lineHeight: 21, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 14, lineHeight: 19, color: colors.tintaSuave },
  track: {
    width: 52,
    height: 32,
    padding: 6,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.tintaSuave,
    backgroundColor: colors.hueso,
    justifyContent: 'center',
  },
  trackOn: {
    paddingHorizontal: 3,
    borderColor: colors.verdeProfundo,
    backgroundColor: colors.verdeProfundo,
    alignItems: 'flex-end',
  },
  thumb: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.tintaSuave },
  thumbOn: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.blanco },
});
