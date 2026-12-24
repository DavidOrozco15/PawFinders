import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { colors, fonts } from '@/constants/theme';

type CheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  link?: { label: string; onPress: () => void };
};

/** El enlace va aparte de la casilla para que abrirlo no la marque. */
export function Checkbox({ label, checked, onChange, link }: CheckboxProps) {
  return (
    <View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        aria-checked={checked}
        onPress={() => onChange(!checked)}
        style={styles.row}>
        <CheckMark checked={checked} />
        <Text style={styles.label}>{label}</Text>
      </Pressable>
      {link ? (
        <Pressable accessibilityRole="link" onPress={link.onPress} style={styles.link}>
          <Text style={styles.linkText}>{link.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Cuadro de la casilla, sin texto. */
export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <View style={[styles.box, checked && styles.boxChecked]}>
      {checked ? <Icon name="listo" size={20} color={colors.blanco} strokeWidth={3} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  box: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.tintaSuave,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: colors.verdeProfundo, borderColor: colors.verdeProfundo },
  label: { flex: 1, fontFamily: fonts.texto, fontSize: 15, lineHeight: 21, color: colors.tinta },
  link: { minHeight: 48, justifyContent: 'center', marginLeft: 38, alignSelf: 'flex-start' },
  linkText: {
    fontFamily: fonts.textoFuerte,
    fontSize: 15,
    color: colors.verdeProfundo,
    textDecorationLine: 'underline',
  },
});
