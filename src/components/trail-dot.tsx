import { StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';
import type { TrailPoint } from '@/lib/trail';

export const TRAIL_DOT_SIZE = 20;

const kindColors = {
  perdida: colors.amarillo,
  pista: colors.turquesa,
  aviso: colors.verdeProfundo,
} as const;

/** Punto del recorrido, igual en el mapa y en la lista. */
export function TrailDot({ kind }: { kind: TrailPoint['kind'] }) {
  return <View collapsable={false} style={[styles.dot, { backgroundColor: kindColors[kind] }]} />;
}

const styles = StyleSheet.create({
  dot: {
    width: TRAIL_DOT_SIZE,
    height: TRAIL_DOT_SIZE,
    borderRadius: TRAIL_DOT_SIZE / 2,
    borderWidth: 2,
    borderColor: colors.tinta,
  },
});
