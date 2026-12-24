import type { TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts } from '@/constants/theme';

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & { icon: IconName; label: string };

export function TabButton({ icon, label, isFocused = false, ...props }: TabButtonProps) {
  const color = isFocused ? colors.tinta : colors.tintaSuave;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      aria-selected={isFocused}
      style={styles.button}>
      <View style={[styles.pill, isFocused && styles.pillFocused]}>
        <Icon name={icon} size={23} color={color} />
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
  label: { fontFamily: fonts.textoFuerte, fontSize: 13 },
});
