import type { ReactNode } from 'react';
import { Link, type Href } from 'expo-router';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { colors, fonts, radius, spacing } from '@/constants/theme';

type TileProps = {
  href: Href;
  icon: IconName;
  label: string;
  color: string;
  iconBackground?: string;
  /** Reemplaza el ícono, por ejemplo con fotos. */
  media?: ReactNode;
  detail?: string;
  style?: ViewStyle;
};

/** Bloque de los paneles de Inicio y Perfil. */
export function Tile({
  href,
  icon,
  label,
  color,
  iconBackground = colors.blanco,
  media,
  detail,
  style,
}: TileProps) {
  return (
    <Link href={href} asChild>
      <Press
        accessibilityRole="link"
        style={StyleSheet.flatten([styles.tile, { backgroundColor: color }, style])}>
        {media ?? (
          <View style={[styles.icon, { backgroundColor: iconBackground }]}>
            <Icon name={icon} />
          </View>
        )}
        <View style={styles.text}>
          <Text style={styles.label}>{label}</Text>
          {detail ? <Text style={styles.detail}>{detail}</Text> : null}
        </View>
      </Press>
    </Link>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 150,
    padding: spacing.md,
    borderRadius: radius.bloque,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: 4 },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tinta },
  label: { fontFamily: fonts.titulo, fontSize: 21, lineHeight: 24, color: colors.tinta },
});
