import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { colors, fonts } from '@/constants/theme';

export function FieldError({ children }: { children: string }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.row}>
      <Icon name="alerta" size={17} color={colors.error} />
      <Text style={styles.text}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  text: {
    flex: 1,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    lineHeight: 19,
    color: colors.error,
  },
});
