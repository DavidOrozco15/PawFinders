import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, spacing } from '@/constants/theme';

type PendingScreenProps = {
  /** Solo en las pestañas: las demás pantallas ya muestran su título en la barra superior. */
  title?: string;
  description: string;
  children?: ReactNode;
};

/** Pantalla provisional. Se reemplaza cuando se programe su módulo. */
export function PendingScreen({ title, description, children }: PendingScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        title ? { paddingTop: insets.top + spacing.lg } : null,
      ]}>
      {title ? (
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      ) : null}
      <Text style={styles.description}>{description}</Text>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 34, color: colors.tinta },
  description: {
    fontFamily: fonts.textoSemi,
    fontSize: 16,
    lineHeight: 22,
    color: colors.tintaSuave,
  },
});
