import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { HouseLogo } from '@/components/house-logo';
import { PetPin } from '@/components/pet-pin';
import { Tile } from '@/components/tile';
import { colors, fonts, spacing } from '@/constants/theme';
import { usePostMatches } from '@/lib/match-list';
import { describeMatches } from '@/lib/match-text';
import { enterFromBottom, useAppear, useSuccessVibration } from '@/lib/motion';
import { usePost, type Post } from '@/lib/posts';

/** Confirmación, con lo que más ayuda en las primeras horas. */
export default function ListoScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = usePost(id);
  const { data: matches = [] } = usePostMatches(id);
  const goHome = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (post?.status === 'encontrada') return <FoundPublished id={id} onClose={goHome} />;
  return (
    <AccountScreen
      back={{ cerrar: true, onPress: goHome }}
      footer={
        <>
          {matches.length > 0 ? (
            <Button
              label={`Ver ${describeMatches(matches.length)}`}
              variant="urgente"
              icon={<Icon name="huella" />}
              onPress={() =>
                router.push({ pathname: '/publicacion/[id]/coincidencias', params: { id } })
              }
            />
          ) : null}
          <Button
            label="Ir al panel de búsqueda"
            onPress={() =>
              router.replace({ pathname: '/publicacion/[id]/busqueda', params: { id } })
            }
          />
          <Button label="Volver al inicio" variant="texto" onPress={goHome} />
        </>
      }>
      {post ? <PublishedPin post={post} /> : <View style={styles.waiting} />}
      <View style={styles.text}>
        <Text accessibilityRole="header" style={styles.title}>
          {post?.name
            ? `El reporte de ${post.name} ya está publicado`
            : 'Tu reporte ya está publicado'}
        </Text>
        <Text style={styles.detail}>
          Otras personas con cuenta en PawFinders ya lo pueden ver. Tu teléfono no aparece.
        </Text>
      </View>
      <View style={styles.tiles}>
        <Tile
          href={{ pathname: '/publicacion/[id]/cartel', params: { id } }}
          icon="cartel"
          label="Compartir el cartel"
          color={colors.amarillo}
        />
        <Tile
          href={{ pathname: '/publicacion/[id]/pasos', params: { id } }}
          icon="lista"
          label="Ver primeros pasos"
          color={colors.turquesa}
        />
      </View>
    </AccountScreen>
  );
}

/** Cuándo toca el suelo el marcador, en milisegundos. */
const LANDING = 420;

/** El marcador cae en el mapa y salen ondas: el reporte ya le llega a la gente. */
function PublishedPin({ post }: { post: Post }) {
  const appear = useAppear();
  useSuccessVibration(LANDING);
  return (
    <Animated.View
      style={[
        styles.hero,
        appear({ from: { opacity: 0, transform: [{ scale: 0.96 }] }, duration: 250 }),
      ]}>
      {[0, 1].map((wave) => (
        <Animated.View
          key={wave}
          style={[
            styles.wave,
            appear({
              from: { opacity: 0.7, transform: [{ scale: 0.15 }] },
              to: { opacity: 0, transform: [{ scale: 1.25 }] },
              duration: 800,
              delay: LANDING + wave * 200,
            }),
            // Antes de caer el marcador no se ven.
            { animationFillMode: 'forwards' },
          ]}
        />
      ))}
      <Animated.View
        style={appear({
          from: { opacity: 0, transform: [{ translateY: -70 }] },
          duration: 380,
          delay: 180,
          pop: true,
        })}>
        <PetPin post={post} selected width={PIN_WIDTH} />
      </Animated.View>
      <Animated.View
        style={[
          styles.badge,
          appear({
            from: { opacity: 0, transform: [{ translateY: 10 }] },
            duration: 220,
            delay: LANDING,
          }),
        ]}>
        <Text style={styles.badgeText}>Reporte publicado</Text>
      </Animated.View>
    </Animated.View>
  );
}

/** PUB-08. */
function FoundPublished({ id, onClose }: { id: string; onClose: () => void }) {
  useSuccessVibration(0);
  const router = useRouter();
  return (
    <AccountScreen
      back={{ cerrar: true, onPress: onClose }}
      footer={
        <>
          <Button
            label="Ver en el mapa"
            onPress={() =>
              router.dismissTo({ pathname: '/mapa', params: { id, vez: String(Date.now()) } })
            }
          />
          <Button
            label="Compartir el cartel"
            variant="urgente"
            icon={<Icon name="cartel" />}
            onPress={() => router.push({ pathname: '/publicacion/[id]/cartel', params: { id } })}
          />
          <Button
            label="Ver la publicación"
            variant="suave"
            onPress={() => router.replace({ pathname: '/publicacion/[id]', params: { id } })}
          />
          <Button label="Volver al inicio" variant="texto" onPress={onClose} />
        </>
      }>
      <Animated.View entering={enterFromBottom} style={styles.house}>
        <HouseLogo background={colors.turquesa} height={150} />
      </Animated.View>
      <View style={styles.text}>
        <Text accessibilityRole="header" style={styles.title}>
          Gracias por cuidarla
        </Text>
        <Text style={styles.detail}>
          Ya aparece en verde en el mapa. Si se parece a una perdida, le avisamos a su familia.
          Quien diga que es suya tendrá que contarte una seña que no se ve en la foto.
        </Text>
      </View>
    </AccountScreen>
  );
}

const HERO = 280;
const HERO_BOTTOM = 24;
const PIN_WIDTH = 140;
const PIN_HEIGHT = 171;
const WAVE = 220;

const styles = StyleSheet.create({
  waiting: { height: HERO },
  hero: {
    height: HERO,
    paddingBottom: HERO_BOTTOM,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wave: {
    position: 'absolute',
    opacity: 0,
    // El centro queda en la punta del marcador.
    top: (HERO - HERO_BOTTOM) / 2 + PIN_HEIGHT / 2 - WAVE / 2,
    width: WAVE,
    height: WAVE,
    borderRadius: WAVE / 2,
    borderWidth: 5,
    borderColor: colors.verde,
  },
  badge: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 17,
    overflow: 'hidden',
    backgroundColor: colors.amarillo,
  },
  badgeText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  house: {
    height: 260,
    borderRadius: 32,
    backgroundColor: colors.turquesa,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  detail: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
});
