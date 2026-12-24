import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts } from '@/constants/theme';

/**
 * Textos sin caja, sobre el fondo de la pantalla. Los consejos y lo que hay que tener en cuenta van en `Tip`.
 * Un texto queda siempre más cerca de lo que explica que de lo demás.
 */

/** Aclaración corta de un botón. Va justo encima de él. */
export function Note({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <View style={styles.note}>
      <View style={styles.noteIcon}>
        <Icon name={icon} size={18} color={colors.tintaSuave} />
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.noteText}>
        {children}
      </Text>
    </View>
  );
}

/** Título y su explicación, juntos para que se lean como una sola cosa. */
export const TextGroup = ({ children }: { children: ReactNode }) => (
  <View style={styles.group}>{children}</View>
);

/** Explicación debajo del título de una pantalla o de una sección. */
export const Intro = ({ children }: { children: ReactNode }) => (
  <Text style={styles.intro}>{children}</Text>
);

const styles = StyleSheet.create({
  note: {
    paddingHorizontal: 4,
    paddingBottom: 2,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  noteIcon: { flexShrink: 0 },
  noteText: {
    flexShrink: 1,
    fontFamily: fonts.textoSemi,
    fontSize: 14,
    lineHeight: 19,
    color: colors.tintaSuave,
  },
  group: { gap: 8 },
  intro: { fontFamily: fonts.texto, fontSize: 16, lineHeight: 23, color: colors.tintaSuave },
});
