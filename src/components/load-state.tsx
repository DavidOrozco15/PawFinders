import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, spacing } from '@/constants/theme';

/** Mientras llegan los datos, o si no hay conexión para traerlos. */
export function LoadState({ failed }: { failed: boolean }) {
  if (!failed) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator accessibilityLabel="Cargando" size="large" color={colors.verde} />
      </View>
    );
  }
  return (
    <View accessibilityLiveRegion="polite" style={styles.failed}>
      <Text style={styles.title}>No pudimos traer tus datos</Text>
      <Text style={styles.text}>
        Revisa tu conexión a internet. Aparecerán solos cuando vuelva.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 48, alignItems: 'center' },
  failed: {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.bloque,
    backgroundColor: colors.amarilloClaro,
  },
  title: { fontFamily: fonts.titulo, fontSize: 19, color: colors.tinta },
  text: { fontFamily: fonts.texto, fontSize: 16, lineHeight: 22, color: colors.tinta },
});
