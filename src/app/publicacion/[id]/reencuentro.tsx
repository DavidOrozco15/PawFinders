import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { css, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { HouseWithToes } from '@/components/house-logo';
import { Icon } from '@/components/icon';
import { colors, fonts, spacing } from '@/constants/theme';
import { cssOut, useAppear, useSuccessVibration } from '@/lib/motion';
import { usePostNotices } from '@/lib/notice-list';
import { capitalize, getFinderName, joinNames } from '@/lib/notice-text';
import { thankFinders } from '@/lib/notices';
import { usePost } from '@/lib/posts';
import { useAction } from '@/lib/use-action';

// Primero llegan las huellas, luego se asienta la casa y al final sale el título.
const HOUSE_DELAY = 360;
const TOES_DELAY = 620;
const TITLE_DELAY = 820;

/** Huellas que caminan hasta la puerta. Se miden desde la esquina de arriba de la casa. */
const steps = [
  { left: 20, top: 316, angle: 20 },
  { left: 66, top: 284, angle: 34 },
  { left: 54, top: 246, angle: 14 },
  { left: 100, top: 214, angle: 26 },
];

type PawProps = (typeof steps)[number] & { order: number };

function Paw({ order, left, top, angle }: PawProps) {
  if (useReducedMotion()) return null;
  return (
    <View style={[styles.paw, { left, top, transform: [{ rotate: `${angle}deg` }] }]}>
      <Animated.View style={[motion.pawSteps, { animationDelay: order * 110 }]}>
        <Icon name="huella" size={32} color={colors.turquesaClaro} strokeWidth={2.5} />
      </Animated.View>
    </View>
  );
}

/** Cierre del caso, con las gracias a quienes avisaron. */
export default function ReencuentroScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = usePost(id);
  const { data: notices = [] } = usePostNotices(id);
  const { busy, error, run } = useAction();
  const appear = useAppear();
  useSuccessVibration(HOUSE_DELAY + 200);
  const pending = notices.filter(({ thankedAt }) => !thankedAt);
  const found = post?.returnedBy === 'familia';
  const names = capitalize(joinNames(notices.map(getFinderName)));
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.main}>
        <View>
          {steps.map((step, index) => (
            <Paw key={index} order={index} {...step} />
          ))}
          <Animated.View
            style={appear({
              from: { opacity: 0, transform: [{ translateY: 12 }, { scale: 0.92 }] },
              duration: 420,
              delay: HOUSE_DELAY,
              pop: true,
            })}>
            <HouseWithToes
              background={colors.verde}
              color={colors.blanco}
              height={210}
              delay={TOES_DELAY}
            />
          </Animated.View>
        </View>
        <Animated.View
          style={appear({
            from: { opacity: 0, transform: [{ translateY: 16 }] },
            duration: 300,
            delay: TITLE_DELAY,
          })}>
          <Text accessibilityRole="header" style={styles.title}>
            {found ? 'Volvió con su familia' : `${post?.name || 'Tu mascota'} volvió a casa`}
          </Text>
        </Animated.View>
      </View>
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Text style={styles.text}>
          {found
            ? 'Gracias por cuidarla. La publicación quedó cerrada.'
            : notices.length === 0
              ? '¡Qué alegría! El reporte quedó cerrado.'
              : pending.length > 0
                ? `${names} ${notices.length === 1 ? 'ayudó' : 'ayudaron'} en esta búsqueda.`
                : 'Ya les dimos las gracias de tu parte.'}
        </Text>
        {error ? <FieldError>{error}</FieldError> : null}
        {pending.length > 0 ? (
          <Button
            label="Dar las gracias"
            variant="urgente"
            onPress={() => run(() => thankFinders(pending))}
            loading={busy}
          />
        ) : null}
        <Button
          label="Volver al inicio"
          variant={pending.length > 0 ? 'suave' : 'urgente'}
          onPress={() => router.dismissTo('/')}
        />
        <Button
          label="Ver mis publicaciones"
          variant="suave"
          onPress={() => router.dismissTo('/mis-publicaciones')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.verde },
  main: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paw: { position: 'absolute' },
  title: {
    fontFamily: fonts.titulo,
    fontSize: 44,
    lineHeight: 48,
    textAlign: 'center',
    color: colors.blanco,
  },
  sheet: {
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    backgroundColor: colors.hueso,
  },
  text: {
    marginBottom: 4,
    fontFamily: fonts.texto,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    color: colors.tinta,
  },
});

const motion = css.create({
  pawSteps: {
    animationName: {
      '0%': { opacity: 0, transform: [{ scale: 0.8 }] },
      '25%': { opacity: 1, transform: [{ scale: 1 }] },
      '60%': { opacity: 1, transform: [{ scale: 1 }] },
      '100%': { opacity: 0, transform: [{ scale: 1 }] },
    },
    animationDuration: 620,
    animationTimingFunction: cssOut,
    animationFillMode: 'both',
  },
});
