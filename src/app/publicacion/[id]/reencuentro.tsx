import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { HouseLogo } from '@/components/house-logo';
import { colors, fonts, spacing } from '@/constants/theme';
import { usePostNotices } from '@/lib/notice-list';
import { capitalize, getFinderName, joinNames } from '@/lib/notice-text';
import { thankFinders } from '@/lib/notices';
import { usePost } from '@/lib/posts';
import { useAction } from '@/lib/use-action';

/** Cierre del caso, con las gracias a quienes avisaron. */
export default function ReencuentroScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = usePost(id);
  const { data: notices = [] } = usePostNotices(id);
  const { busy, error, run } = useAction();
  const pending = notices.filter(({ thankedAt }) => !thankedAt);
  const found = post?.returnedBy === 'familia';
  const names = capitalize(joinNames(notices.map(getFinderName)));
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.main}>
        <Animated.View entering={ZoomIn.duration(420)}>
          <HouseLogo background={colors.verde} color={colors.blanco} height={210} />
        </Animated.View>
        <Animated.View entering={FadeInUp.duration(340).delay(180)}>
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
