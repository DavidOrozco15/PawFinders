import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  cubicBezier,
  Easing,
  FadeInDown,
  FadeInUp,
  FadeOutDown,
  FadeOutUp,
  useReducedMotion,
} from 'react-native-reanimated';

/** Arranca rápido y termina suave: lo que entra, sale o responde al dedo. */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
/** Lo que se mueve de un lugar a otro sin salir de la pantalla. */
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
/** Hojas que suben desde el borde. */
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

/** Las mismas curvas para `transition…` y `animation…` en los estilos. */
export const cssOut = cubicBezier(0.23, 1, 0.32, 1);
/** Se pasa un poco antes de quedar quieta. Solo para casillas y celebraciones. */
export const cssPop = cubicBezier(0.34, 1.4, 0.64, 1);

const ENTER_TIME = 250;
const LEAVE_TIME = 180;
const STEP_TIME = 45;
const MAX_STEPS = 6;

// Lo que entra por un lado sale por el mismo. Reanimated las omite con el movimiento reducido.
export const enterFromBottom = FadeInDown.duration(ENTER_TIME).easing(EASE_OUT);
export const leaveToBottom = FadeOutDown.duration(LEAVE_TIME).easing(EASE_OUT);
export const enterFromTop = FadeInUp.duration(ENTER_TIME).easing(EASE_OUT);
export const leaveToTop = FadeOutUp.duration(LEAVE_TIME).easing(EASE_OUT);

/** Entrada de un elemento de una lista corta, un poco después del anterior. */
export const enterInOrder = (order: number) =>
  FadeInDown.duration(ENTER_TIME)
    .delay(Math.min(order, MAX_STEPS) * STEP_TIME)
    .easing(EASE_OUT);

type Move = { translateY: number } | { scale: number };
type Frame = { opacity?: number; transform?: Move[] };
type Appear = { from: Frame; to?: Frame; duration: number; delay?: number; pop?: boolean };

/**
 * Animación que se ve una vez, al abrir una pantalla. Con el movimiento reducido solo cambia la
 * transparencia, sin esperas.
 */
export function useAppear() {
  const reduced = useReducedMotion();
  return ({ from, to = {}, duration, delay = 0, pop = false }: Appear) => {
    const still = (from.transform ?? []).map((move) =>
      'scale' in move ? { scale: 1 } : { translateY: 0 },
    );
    return {
      animationName: reduced
        ? { from: { opacity: from.opacity ?? 1 }, to: { opacity: to.opacity ?? 1 } }
        : { from, to: { opacity: 1, transform: still, ...to } },
      animationDuration: duration,
      animationDelay: reduced ? 0 : delay,
      animationTimingFunction: pop && !reduced ? cssPop : cssOut,
      animationFillMode: 'both' as const,
    };
  };
}

// La vibración acompaña lo que se ve: si el teléfono no la tiene, no pasa nada.
const vibrate = (start: () => Promise<void>) => {
  if (Platform.OS !== 'web') start().catch(() => {});
};

export const vibrateLight = () => vibrate(() => Haptics.selectionAsync());

/** Vibra una vez al abrir la pantalla, cuando la animación llega a su punto. */
export function useSuccessVibration(delay: number) {
  useEffect(() => {
    const timer = setTimeout(
      () => vibrate(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
      delay,
    );
    return () => clearTimeout(timer);
  }, [delay]);
}
