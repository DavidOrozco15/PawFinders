import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/constants/theme';

const variants = {
  principal: { background: colors.verdeProfundo, text: colors.blanco },
  suave: { background: colors.turquesaClaro, text: colors.tinta },
  texto: { background: 'transparent', text: colors.verdeProfundo },
  urgente: { background: colors.amarillo, text: colors.tinta },
  /** Lo que no se puede deshacer o es grave. */
  alerta: { background: colors.error, text: colors.blanco },
  peligro: { background: 'transparent', text: colors.error },
} as const;

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: keyof typeof variants;
  icon?: ReactNode;
  disabled?: boolean;
  /** Muestra que la acción está en curso y evita que se envíe dos veces. */
  loading?: boolean;
};

export function Button({
  label,
  onPress,
  variant = 'principal',
  icon,
  disabled = false,
  loading = false,
}: ButtonProps) {
  const palette = disabled
    ? { background: colors.borde, text: colors.tintaSuave }
    : variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.background },
        pressed && styles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  label: { fontFamily: fonts.textoFuerte, fontSize: 17, textAlign: 'center' },
});
