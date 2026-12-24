import type { TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts } from '@/constants/theme';

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & {
    icon: IconName;
    label: string;
    /** Cuántas cosas nuevas hay. */
    badge?: number;
  };

export function TabButton({ icon, label, badge = 0, isFocused = false, ...props }: TabButtonProps) {
  const color = isFocused ? colors.tinta : colors.tintaSuave;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={badge > 0 ? `${label}, ${badge} sin leer` : label}
      accessibilityState={{ selected: isFocused }}
      aria-selected={isFocused}
      style={styles.button}>
      <View style={[styles.pill, isFocused && styles.pillFocused]}>
        <Icon name={icon} size={23} color={color} />
        {badge > 0 ? <Text style={styles.badge}>{badge > 9 ? '9+' : badge}</Text> : null}
      </View>
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  pill: {
    width: 56,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillFocused: { backgroundColor: colors.turquesa },
  badge: {
    position: 'absolute',
    top: -4,
    right: 4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: colors.error,
    fontFamily: fonts.textoFuerte,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.blanco,
  },
  label: { fontFamily: fonts.textoFuerte, fontSize: 13 },
});
