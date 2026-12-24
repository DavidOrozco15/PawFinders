import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ART_SIZE, CommunityArt, PosterArt, PrivacyArt, TrailArt } from '@/components/intro-art';
import { colors, fonts, spacing } from '@/constants/theme';

type Slide = { color: string; art: ReactNode; title: string; text: string };

const slides: Slide[] = [
  {
    color: colors.verde,
    art: <CommunityArt />,
    title: 'Juntos las traemos a casa',
    text: 'PawFinders une a los vecinos de Bucaramanga para encontrar a las mascotas perdidas.',
  },
  {
    color: colors.amarillo,
    art: <PosterArt />,
    title: '¿Se perdió tu mascota?',
    text: 'Publica su foto y marca en el mapa dónde la viste por última vez. También te damos un cartel para compartir.',
  },
  {
    color: colors.turquesa,
    art: <TrailArt />,
    title: '¿Viste una perdida?',
    text: 'Cuenta dónde la viste o avisa que está contigo. Cada pista acerca a su familia.',
  },
  {
    color: colors.verdeProfundo,
    art: <PrivacyArt />,
    title: 'Tú decides quién te llama',
    text: 'Tu teléfono nunca sale en una publicación. Solo lo ve la persona con quien tú lo compartes.',
  },
];

/** Alto de los textos de una diapositiva, con el título en dos líneas. */
const TEXTS_HEIGHT = 230;

/** El dibujo crece o se encoge para que los textos quepan sin deslizar. */
const getArtScale = (available: number) =>
  Math.min(Math.max((available - TEXTS_HEIGHT) / ART_SIZE, 0.65), 1.15);

/** Diapositivas que cuentan qué es la app. `onDone` corre al terminar o al saltarlas. */
export function IntroSlides({ lastLabel, onDone }: { lastLabel: string; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance>(null);
  const [current, setCurrent] = useState(0);
  const [height, setHeight] = useState(0);
  const paddingTop = insets.top + spacing.lg;
  const scale = getArtScale(height - paddingTop);
  const isLast = current === slides.length - 1;

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(nativeEvent.contentOffset.x / width);
    setCurrent(Math.min(Math.max(index, 0), slides.length - 1));
  };
  const next = () =>
    isLast ? onDone() : scroller.current?.scrollTo({ x: width * (current + 1), animated: true });

  return (
    <View style={styles.root}>
      <StatusBar style={current === 0 || isLast ? 'light' : 'dark'} />
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
        testID="diapositivas"
        style={styles.fill}>
        {slides.map(({ color, art, title, text }, index) => {
          const active = index === current;
          return (
            <View
              key={title}
              // El lector de pantalla solo lee la diapositiva que se ve.
              aria-hidden={!active}
              accessibilityElementsHidden={!active}
              importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
              style={{ width, height }}>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.slide}>
                <View style={[styles.panel, { backgroundColor: color, paddingTop }]}>
                  <Animated.View
                    aria-hidden
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={[
                      styles.art,
                      {
                        margin: (ART_SIZE * (scale - 1)) / 2,
                        transform: [{ scale: active ? scale : scale * 0.8 }],
                      },
                    ]}>
                    {art}
                  </Animated.View>
                </View>
                <View style={styles.texts}>
                  <Text accessibilityRole="header" style={styles.title}>
                    {title}
                  </Text>
                  <Text style={styles.text}>{text}</Text>
                </View>
              </ScrollView>
            </View>
          );
        })}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <View
          accessible
          accessibilityLabel={`Diapositiva ${current + 1} de ${slides.length}`}
          style={styles.dots}>
          {slides.map(({ title }, index) => (
            <Animated.View
              key={title}
              style={[styles.dot, index === current && styles.dotActive]}
            />
          ))}
        </View>
        <Button label={isLast ? lastLabel : 'Siguiente'} onPress={next} />
      </View>
      {isLast ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={onDone}
          style={[styles.skip, { top: insets.top + spacing.sm }]}>
          <Text style={styles.skipText}>Saltar</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.hueso },
  fill: { flex: 1 },
  slide: { flexGrow: 1 },
  panel: {
    flexGrow: 1,
    paddingBottom: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  art: { transitionProperty: 'transform', transitionDuration: 320 },
  texts: { paddingTop: 28, paddingHorizontal: spacing.lg, gap: 10 },
  title: {
    fontFamily: fonts.titulo,
    fontSize: 30,
    lineHeight: 34,
    textAlign: 'center',
    color: colors.tinta,
  },
  text: {
    // Las diapositivas de dos y tres líneas quedan a la misma altura.
    minHeight: 72,
    fontFamily: fonts.texto,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    color: colors.tintaSuave,
  },
  footer: { paddingTop: spacing.md, paddingHorizontal: 20, gap: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.borde,
    transitionProperty: ['width', 'backgroundColor'],
    transitionDuration: 220,
  },
  dotActive: { width: 28, backgroundColor: colors.verdeProfundo },
  skip: {
    position: 'absolute',
    right: spacing.md,
    minHeight: 48,
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: colors.blanco,
  },
  skipText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
});
