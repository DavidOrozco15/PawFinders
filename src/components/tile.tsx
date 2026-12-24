import { Link, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts, radius, spacing } from '@/constants/theme';

type TileProps = {
  href: Href;
  icon: IconName;
  label: string;
  color: string;
  iconBackground?: string;
  style?: ViewStyle;
};

/** Bloque del panel de inicio. */
export function Tile({
  href,
  icon,
  label,
  color,
  iconBackground = colors.blanco,
  style,
}: TileProps) {
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        style={StyleSheet.flatten([styles.tile, { backgroundColor: color }, style])}>
        <View style={[styles.icon, { backgroundColor: iconBackground }]}>
          <Icon name={icon} />
        </View>
        <Text style={styles.label}>{label}</Text>
      </Pressable>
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
  label: { fontFamily: fonts.titulo, fontSize: 21, lineHeight: 24, color: colors.tinta },
});
