import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { colors, radius } from '@/constants/theme';

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** Verde, para una opción activa. */
  active?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({ icon, label, onPress, active, disabled, style }: IconButtonProps) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, active && styles.active, style]}>
      <Icon name={icon} color={active ? colors.blanco : colors.tinta} />
    </Press>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48,
    height: 48,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.verdeProfundo },
});
