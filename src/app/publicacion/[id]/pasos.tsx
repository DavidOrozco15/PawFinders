import { Link, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { AccountScreen, Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Icon } from '@/components/icon';
import { StepCheckbox } from '@/components/step-checkbox';
import { PostMissing } from '@/components/post-missing';
import { Press } from '@/components/press';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useFirstSteps } from '@/lib/first-steps';
import { catLifeOptions } from '@/lib/guide';
import { EASE_IN_OUT, vibrateLight } from '@/lib/motion';
import { usePost, type Post } from '@/lib/posts';
import { useSession } from '@/lib/session';

/** BUS-06: qué hacer en las primeras horas, según la mascota. */
export default function PasosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.ownerId !== uid || post.status !== 'perdida') {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <Steps post={post} />;
}

function Steps({ post }: { post: Post }) {
  const router = useRouter();
  const params = { id: post.id };
  const { guide, done, toggle, catLife, setCatLife } = useFirstSteps(post);
  const part = done.length / guide.steps.length;
  const bar = useAnimatedStyle(() => ({
    width: withTiming(`${part * 100}%`, { duration: 240, easing: EASE_IN_OUT }),
  }));

  return (
    <AccountScreen
      title="Primeros pasos"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      footer={
        <Button
          label="Hacer el cartel"
          variant="urgente"
          icon={<Icon name="cartel" />}
          onPress={() => router.push({ pathname: '/publicacion/[id]/cartel', params })}
        />
      }>
      <View style={styles.list}>
        <View style={styles.progress}>
          <Text accessibilityLiveRegion="polite" style={styles.count}>
            {done.length} de {guide.steps.length}
          </Text>
          <View style={styles.track}>
            <Animated.View style={[styles.bar, bar]} />
          </View>
          <Text accessibilityRole="header" style={styles.guide}>
            {guide.title}
          </Text>
          <Text style={styles.progressText}>Las primeras horas son las que más cuentan.</Text>
        </View>
        {post.behavior === null ? (
          <Link href={{ pathname: '/publicacion/[id]/editar', params }} asChild>
            <Press accessibilityRole="link" style={styles.ask}>
              <Text style={styles.askText}>
                ¿Se asusta con facilidad? Dilo en “Si alguien la ve”, al editar el reporte, y la
                guía cambia.
              </Text>
              <Icon name="flecha" size={20} />
            </Press>
          </Link>
        ) : null}
        {post.species === 'gato' ? (
          <Chips
            label="¿Cómo vive?"
            options={catLifeOptions}
            value={catLife}
            onChange={setCatLife}
          />
        ) : null}
        <Tip icon="huella">
          <Strong>Si aparece cerca.</Strong> {guide.ifSeen}
        </Tip>
        {guide.steps.map((step) => (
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
  guide: { fontFamily: fonts.titulo, fontSize: 22, lineHeight: 26, color: colors.blanco },
  progressText: { fontFamily: fonts.textoSemi, fontSize: 16, color: colors.blanco },
  ask: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderRadius: 24,
    backgroundColor: colors.turquesaClaro,
    flexDirection: 'row',
    alignItems: 'center',
  },
  askText: {
    flex: 1,
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 20,
    color: colors.tinta,
  },
});
