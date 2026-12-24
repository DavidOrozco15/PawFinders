import { useState, type ComponentProps } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { css, useReducedMotion } from 'react-native-reanimated';

import { cssOut } from '@/lib/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressProps = Omit<ComponentProps<typeof Pressable>, 'style'> & {
  style?: StyleProp<ViewStyle>;
};

/**
 * Lo que se puede tocar: se hunde un poco apenas lo toca el dedo. No la uses alrededor de un mapa,
 * que en Android no se puede encoger sin parpadear.
 */
export function Press({ style, disabled, onPressIn, onPressOut, ...props }: PressProps) {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  // Si se deshabilita con el dedo encima, el teléfono no avisa que lo soltó.
  if (disabled && pressed) setPressed(false);
  return (
    <AnimatedPressable
      {...props}
      disabled={disabled}
      onPressIn={(event: GestureResponderEvent) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[styles.base, style, pressed && (reduced ? styles.dimmed : styles.pressed)]}
    />
  );
}

const styles = css.create({
  base: {
    opacity: 1,
    transform: [{ scale: 1 }],
    transitionProperty: ['transform', 'opacity', 'backgroundColor', 'borderColor'],
    transitionDuration: 120,
    transitionTimingFunction: cssOut,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  dimmed: { opacity: 0.7 },
});
