import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { HouseLogo } from '@/components/house-logo';
import { colors, fonts, spacing } from '@/constants/theme';
import { usePost } from '@/lib/posts';

/** Cierre del caso. "Darles las gracias" llega con los avisos del módulo 6. */
export default function ReencuentroScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = usePost(id);
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.main}>
        <Animated.View entering={ZoomIn.duration(420)}>
          <HouseLogo background={colors.verde} color={colors.blanco} height={210} />
        </Animated.View>
        <Animated.View entering={FadeInUp.duration(340).delay(180)}>
          <Text accessibilityRole="header" style={styles.title}>
            {post?.name || 'Tu mascota'} volvió a casa
          </Text>
        </Animated.View>
      </View>
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Text style={styles.text}>¡Qué alegría! El reporte quedó cerrado.</Text>
        <Button label="Volver al inicio" variant="urgente" onPress={() => router.dismissTo('/')} />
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
