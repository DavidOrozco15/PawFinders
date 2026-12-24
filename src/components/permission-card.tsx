import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import type { PermissionPoint } from '@/lib/permission';

type PermissionCardProps = {
  title: string;
  icon: IconName;
  points: readonly PermissionPoint[];
  link?: { label: string; onPress: () => void };
  /** La casilla con la que se autoriza. */
  children?: ReactNode;
};

/** PRI-02: explica un permiso por partes, con la casilla al final. */
export function PermissionCard({ title, icon, points, link, children }: PermissionCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Icon name={icon} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
      <PermissionPoints points={points} />
      {link ? (
        <Pressable accessibilityRole="link" onPress={link.onPress} style={styles.link}>
          <Text style={styles.linkText}>{link.label}</Text>
          <Icon name="flecha" size={18} color={colors.verdeProfundo} />
        </Pressable>
      ) : null}
      {children ? <View style={styles.accept}>{children}</View> : null}
    </View>
  );
}

export const PermissionPoints = ({ points }: { points: readonly PermissionPoint[] }) => (
  <View style={styles.points}>
    {points.map(({ icon, title, text }) => (
      <View key={title} style={styles.point}>
        <View style={styles.pointIcon}>
          <Icon name={icon} size={20} color={colors.verdeProfundo} />
        </View>
        <View style={styles.pointTexts}>
          <Text style={styles.pointTitle}>{title}</Text>
          <Text style={styles.pointText}>{text}</Text>
        </View>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.amarilloClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontFamily: fonts.titulo, fontSize: 21, lineHeight: 25, color: colors.tinta },
  points: { gap: 14 },
  point: { flexDirection: 'row', gap: spacing.sm },
  pointIcon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointTexts: { flex: 1, gap: 2 },
  pointTitle: { fontFamily: fonts.textoFuerte, fontSize: 15, lineHeight: 20, color: colors.tinta },
  pointText: { fontFamily: fonts.texto, fontSize: 15, lineHeight: 21, color: colors.tintaSuave },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, marginVertical: -6 },
  linkText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.verdeProfundo },
  accept: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 20,
    backgroundColor: colors.turquesaClaro,
  },
});
