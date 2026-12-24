import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { StepCheckbox } from '@/components/step-checkbox';
import { PostMissing } from '@/components/post-missing';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { firstSteps, useFirstSteps } from '@/lib/first-steps';
import { EASE_IN_OUT, vibrateLight } from '@/lib/motion';
import { usePost } from '@/lib/posts';
import { useSession } from '@/lib/session';

/** BUS-06: qué hacer en las primeras horas. */
export default function PasosScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  const { done, toggle } = useFirstSteps(id);
  const part = done.length / firstSteps.length;
  const bar = useAnimatedStyle(() => ({
    width: withTiming(`${part * 100}%`, { duration: 240, easing: EASE_IN_OUT }),
  }));

  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.ownerId !== uid || post.status !== 'perdida') {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }

  return (
    <AccountScreen
      title="Primeros pasos"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      footer={
        <Button
          label="Hacer el cartel"
          variant="urgente"
          icon={<Icon name="cartel" />}
          onPress={() => router.push({ pathname: '/publicacion/[id]/cartel', params: { id } })}
        />
      }>
      <View style={styles.list}>
        <View style={styles.progress}>
          <Text accessibilityLiveRegion="polite" style={styles.count}>
            {done.length} de {firstSteps.length}
          </Text>
          <View style={styles.track}>
            <Animated.View style={[styles.bar, bar]} />
          </View>
          <Text style={styles.progressText}>Las primeras horas son las que más cuentan.</Text>
        </View>
        {firstSteps.map((step) => (
          <StepCheckbox
            key={step.id}
            title={step.title}
            text={step.text}
            checked={done.includes(step.id)}
            // Este reporte ya está publicado.
            fixed={step.id === 'publicar'}
            onPress={() => {
              if (!done.includes(step.id)) vibrateLight();
              toggle(step.id);
            }}
          />
        ))}
      </View>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  progress: {
    padding: 20,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.verdeProfundo,
  },
  count: { fontFamily: fonts.titulo, fontSize: 40, lineHeight: 44, color: colors.blanco },
  track: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  bar: { height: 10, borderRadius: 5, backgroundColor: colors.amarillo },
  progressText: { fontFamily: fonts.textoSemi, fontSize: 16, color: colors.blanco },
});
