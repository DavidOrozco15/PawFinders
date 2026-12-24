import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts, spacing } from '@/constants/theme';

type TipProps = { icon: IconName; color?: string; children: ReactNode };

/** Nota corta con ícono, dentro de una pantalla. */
export function Tip({ icon, color = colors.amarilloClaro, children }: TipProps) {
  return (
    <View style={[styles.box, { backgroundColor: color }]}>
      <Icon name={icon} size={22} />
      <Text style={styles.text}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: 24 },
  text: {
    flex: 1,
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 21,
    color: colors.tinta,
  },
});
