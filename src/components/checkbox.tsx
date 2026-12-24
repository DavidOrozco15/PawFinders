import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { css } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { colors, fonts } from '@/constants/theme';
import { cssOut, cssPop } from '@/lib/motion';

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
    <Animated.View style={[mark.box, checked && mark.boxChecked]}>
      <Animated.View style={[mark.check, checked && mark.checkVisible]}>
        <Icon name="listo" size={20} color={colors.blanco} strokeWidth={3} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  label: { flex: 1, fontFamily: fonts.texto, fontSize: 15, lineHeight: 21, color: colors.tinta },
  link: { minHeight: 48, justifyContent: 'center', marginLeft: 38, alignSelf: 'flex-start' },
  linkText: {
    fontFamily: fonts.textoFuerte,
    fontSize: 15,
    color: colors.verdeProfundo,
    textDecorationLine: 'underline',
  },
});

const mark = css.create({
  box: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.tintaSuave,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    transitionProperty: ['backgroundColor', 'borderColor'],
    transitionDuration: 150,
    transitionTimingFunction: cssOut,
  },
  check: {
    opacity: 0,
    transform: [{ scale: 0.5 }],
    transitionProperty: ['opacity', 'transform'],
    transitionDuration: 200,
    transitionTimingFunction: cssPop,
  },
  checkVisible: { opacity: 1, transform: [{ scale: 1 }] },
  boxChecked: { backgroundColor: colors.verdeProfundo, borderColor: colors.verdeProfundo },
});
