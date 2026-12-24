import { StyleSheet, Text, View } from 'react-native';

import { CheckMark } from '@/components/checkbox';
import { Press } from '@/components/press';
import { colors, fonts } from '@/constants/theme';

type StepCheckboxProps = {
  title: string;
  text: string;
  checked: boolean;
  /** Se ve marcado y no se puede cambiar. */
  fixed?: boolean;
  onPress: () => void;
};

/** Paso de una lista: toda la tarjeta lo marca. */
export function StepCheckbox({ title, text, checked, fixed = false, onPress }: StepCheckboxProps) {
  return (
    <Press
      accessibilityRole="checkbox"
      accessibilityLabel={title}
      accessibilityHint={text}
      accessibilityState={{ checked, disabled: fixed }}
      aria-checked={checked}
      disabled={fixed}
      onPress={onPress}
      style={styles.card}>
      <CheckMark checked={checked} />
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{text}</Text>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 14,
    borderRadius: 24,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.textoFuerte, fontSize: 16, lineHeight: 20, color: colors.tinta },
  detail: { fontFamily: fonts.texto, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
});
