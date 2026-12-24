import { useEffect, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { colors, spacing } from '@/constants/theme';
import { EASE_SHEET } from '@/lib/motion';

const OPEN_TIME = 350;
const CLOSE_TIME = 220;
/** Parte de la hoja que hay que bajar para cerrarla, contando el impulso del dedo. */
const CLOSE_PART = 0.4;

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Qué dice el fondo a un lector de pantalla. */
  closeLabel: string;
  /** Espacio entre los elementos. */
  gap?: number;
  children: ReactNode;
};

/** Hoja que sube desde abajo. Se cierra al tocar el fondo o al arrastrarla. */
export function Sheet({ visible, ...props }: SheetProps) {
  // Sigue abierta mientras baja.
  const [open, setOpen] = useState(visible);
  if (visible && !open) setOpen(true);
  if (!open) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={props.onClose}>
      {/* En Android cada ventana necesita la suya para reconocer gestos. */}
      <GestureHandlerRootView style={styles.root}>
        <SheetContent leaving={!visible} onClosed={() => setOpen(false)} {...props} />
      </GestureHandlerRootView>
    </Modal>
  );
}

type SheetContentProps = Omit<SheetProps, 'visible'> & { leaving: boolean; onClosed: () => void };

function SheetContent({
  leaving,
  onClosed,
  onClose,
  closeLabel,
  gap = 14,
  children,
}: SheetContentProps) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  // Empieza por fuera de la pantalla hasta saber cuánto mide.
  const height = useSharedValue(window.height);
  const y = useSharedValue(window.height);
  const [measured, setMeasured] = useState(false);
  const [room, setRoom] = useState(0);
  const [content, setContent] = useState(0);
  const fits = content <= room + 1;

  useEffect(() => {
    if (!measured || leaving) return;
    y.set(withTiming(0, { duration: OPEN_TIME, easing: EASE_SHEET }));
  }, [measured, leaving, y]);

  useEffect(() => {
    if (!leaving) return;
    y.set(
      withTiming(height.get(), { duration: CLOSE_TIME, easing: EASE_SHEET }, (finished) => {
        if (finished) scheduleOnRN(onClosed);
      }),
    );
    // Solo al empezar a cerrarse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const dismiss = () => {
    onClosed();
    onClose();
  };

  const sheetMotion = { y, height, onDismiss: dismiss };
  // La barra de arriba siempre arrastra; el resto, solo cuando no hace falta desplazarlo.
  const handleDrag = useSheetDrag({ ...sheetMotion, enabled: !leaving });
  const bodyDrag = useSheetDrag({ ...sheetMotion, enabled: !leaving && fits });

  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const backdrop = useAnimatedStyle(() => ({ opacity: 1 - y.get() / height.get() }));

  return (
    <KeyboardAvoidingView
      behavior="padding"
      pointerEvents={leaving ? 'none' : 'auto'}
      style={styles.content}>
      <Animated.View style={[styles.backdrop, backdrop]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          style={styles.root}
        />
      </Animated.View>
      <Animated.View
        onLayout={({ nativeEvent }) => {
          height.set(nativeEvent.layout.height);
          if (measured) return;
          y.set(nativeEvent.layout.height);
          setMeasured(true);
        }}
        style={[styles.sheet, sheet]}>
        <GestureDetector gesture={handleDrag}>
          <View style={styles.handle}>
            <View style={styles.grabber} />
          </View>
        </GestureDetector>
        <GestureDetector gesture={bodyDrag}>
          <View style={styles.body}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              scrollEnabled={!fits}
              onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}
              onContentSizeChange={(_, size) => setContent(size)}
              contentContainerStyle={{
                paddingHorizontal: spacing.md,
                paddingBottom: insets.bottom + spacing.md,
                gap,
              }}>
              {children}
            </ScrollView>
          </View>
        </GestureDetector>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

type SheetDrag = {
  y: SharedValue<number>;
  height: SharedValue<number>;
  enabled: boolean;
  onDismiss: () => void;
};

/** Mueve la hoja con el dedo y la cierra o la devuelve al soltarla. */
function useSheetDrag({ y, height, enabled, onDismiss }: SheetDrag) {
  const start = useSharedValue(0);
  return usePanGesture({
    enabled,
    activeOffsetY: [-10, 10],
    failOffsetX: [-12, 12],
    onActivate: () => {
      'worklet';
      cancelAnimation(y);
      start.set(y.get());
    },
    onUpdate: ({ translationY }) => {
      'worklet';
      // Hacia arriba no hay más hoja: se queda en su sitio.
      y.set(Math.max(0, start.get() + translationY));
    },
    onDeactivate: ({ velocityY: velocity }) => {
      'worklet';
      const spring = { duration: 300, dampingRatio: 1, velocity, overshootClamping: true };
      // Hasta dónde llegaría con el impulso que lleva.
      const end = y.get() + velocity * 0.2;
      if (end > height.get() * CLOSE_PART) {
        y.set(
          withSpring(height.get(), spring, (finished) => {
            if (finished) scheduleOnRN(onDismiss);
          }),
        );
      } else {
        y.set(withSpring(0, spring));
      }
    },
  });
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(18,48,46,0.5)' },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: colors.hueso,
  },
  handle: { height: 28, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.bordeCampo },
  body: { flexShrink: 1 },
});
