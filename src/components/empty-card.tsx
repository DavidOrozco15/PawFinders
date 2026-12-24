import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { colors, fonts, radius, spacing } from '@/constants/theme';

/** Lista de avisos vacía: qué pasa y qué se verá ahí. */
export function EmptyCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Icon name="avisos" size={84} strokeWidth={1.6} />
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.text}>{children}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 230,
    padding: spacing.md,
    gap: spacing.lg,
    borderRadius: radius.bloque,
    backgroundColor: colors.amarillo,
    justifyContent: 'space-between',
  },
  texts: { gap: 6 },
  title: { fontFamily: fonts.titulo, fontSize: 28, lineHeight: 32, color: colors.tinta },
  text: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 22, color: colors.tinta },
});
