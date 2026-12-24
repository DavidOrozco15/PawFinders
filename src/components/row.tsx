import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { colors, fonts, spacing } from '@/constants/theme';

/** Tarjeta blanca con filas. */
export function RowGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title ? (
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      ) : null}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

type RowProps = {
  icon?: IconName;
  label: string;
  detail?: string;
  /** Botón de texto a la derecha. Sin él, toda la fila se puede tocar y muestra una flecha. */
  action?: { label: string; accessibilityLabel: string; danger?: boolean; disabled?: boolean };
  onPress?: () => void;
};

export function Row({ icon, label, detail, action, onPress }: RowProps) {
  const content = (
    <>
      {icon ? (
        <View style={styles.icon}>
          <Icon name={icon} size={22} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  if (!action) {
    return (
      <Press
        accessibilityRole="button"
        accessibilityLabel={detail ? `${label}. ${detail}` : label}
        onPress={onPress}
        style={styles.row}>
        {content}
        <Icon name="flecha" size={20} />
      </Press>
    );
  }
  return (
    <View style={styles.row}>
      {content}
      <Press
        accessibilityRole="button"
        accessibilityLabel={action.accessibilityLabel}
        accessibilityState={{ disabled: action.disabled }}
        disabled={action.disabled}
        onPress={onPress}
        style={styles.action}>
        <Text style={[styles.actionText, action.danger && styles.danger]}>{action.label}</Text>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  title: { fontFamily: fonts.titulo, fontSize: 20, lineHeight: 24, color: colors.tinta },
  card: { paddingVertical: 4, borderRadius: 24, backgroundColor: colors.blanco },
  row: {
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  label: { fontFamily: fonts.textoFuerte, fontSize: 16, lineHeight: 21, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 14, lineHeight: 19, color: colors.tintaSuave },
  action: { minHeight: 48, minWidth: 48, paddingHorizontal: 4, justifyContent: 'center' },
  actionText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.verdeProfundo },
  danger: { color: colors.error },
});
