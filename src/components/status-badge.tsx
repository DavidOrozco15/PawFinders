import { StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/constants/theme';
import type { Post } from '@/lib/posts';

const statusColors = {
  perdida: { background: colors.amarillo, text: colors.tinta },
  encontrada: { background: colors.verdeProfundo, text: colors.blanco },
  retirada: { background: colors.amarilloClaro, text: colors.tinta },
  'en-casa': { background: colors.verdeProfundo, text: colors.blanco },
} as const;

/** Etiqueta con el color del marcador: amarillo si está perdida, verde si la encontraron. */
export function StatusBadge({ status, children }: { status: Post['status']; children: string }) {
  const { background, text } = statusColors[status];
  return (
    <Text style={[styles.badge, { backgroundColor: background, color: text }]}>{children}</Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    overflow: 'hidden',
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
  },
});
