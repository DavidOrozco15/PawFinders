import { Redirect, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { LoadState } from '@/components/load-state';
import { Photo } from '@/components/photo';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useActivePosts } from '@/lib/active-posts';
import {
  describeDistance,
  describeKind,
  findSimilar,
  SIMILAR_DAYS,
  SIMILAR_KM,
  type NearbyPost,
} from '@/lib/nearby';
import { capitalize } from '@/lib/notice-text';
import { toNewPost, useFoundDraft } from '@/lib/post-draft';
import { useSession } from '@/lib/session';
import { describeElapsed } from '@/lib/time-text';
import { usePublish } from '@/lib/use-publish';

/** PUB-08: mascotas perdidas que pueden ser la encontrada, antes de publicarla. */
export default function ParecidasScreen() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const { loaded, draft } = useFoundDraft();
  const { posts, failed, staleSince } = useActivePosts();
  const { publishing, error, publish } = usePublish();
  const post = draft && toNewPost(draft);
  if (!draft || !post) return loaded ? <Redirect href="/publicar/encontrada" /> : null;

  const similar = posts && findSimilar(posts, { ...post, date: post.lostAt }, uid);
  const kind = describeKind({ species: post.species, status: 'perdida', km: SIMILAR_KM });
  const range = `a menos de ${SIMILAR_KM} km de donde la encontraste, de los últimos ${SIMILAR_DAYS} días`;
  const waiting = !posts && !failed;
  return (
    <AccountScreen
      title={similar?.length ? '¿Es alguna de estas?' : 'Buscamos parecidas'}
      back={{ onPress: () => router.back() }}
      footer={
        <>
          {error ? (
            <FieldError>{`${error} Lo que escribiste sigue guardado aquí.`}</FieldError>
          ) : null}
          <Button
            label={similar?.length ? 'No es ninguna, publicarla' : 'Publicarla'}
            onPress={() => publish(draft)}
            loading={publishing}
            disabled={waiting}
          />
          <Button
            label="Volver"
            variant="texto"
            onPress={() => router.back()}
            disabled={publishing}
          />
        </>
      }>
      {waiting ? (
        <LoadState failed={false} />
      ) : !similar ? (
        <Hero icon="sinRed" title="No pudimos buscar parecidas" color={colors.amarilloClaro}>
          Revisa tu conexión a internet. También puedes publicarla ya: queda guardada en tu teléfono
          y se envía cuando vuelva la red.
        </Hero>
      ) : similar.length > 0 ? (
        <>
          <Text style={styles.text}>
            {capitalize(kind)} {range}. Toca una para ver su reporte y avisarle a su familia.
          </Text>
          <View style={styles.grid}>
            {similar.map((item, index) => (
              <SimilarCard key={item.id} post={item} order={index} />
            ))}
          </View>
        </>
      ) : (
        <Hero icon="buscar" title="Ninguna se parece">
          No hay {kind} {range}. Publícala para que su familia la encuentre.
        </Hero>
      )}
      {similar && staleSince ? (
        <Tip icon="sinRed">Sin conexión. Puede faltar algún reporte reciente.</Tip>
      ) : null}
    </AccountScreen>
  );
}

function SimilarCard({ post, order }: { post: NearbyPost; order: number }) {
  const router = useRouter();
  const name = post.name || 'Sin nombre';
  const detail = [post.color, `a ${describeDistance(post.distance ?? 0)}`]
    .filter(Boolean)
    .join(', ');
  return (
    <Animated.View
      entering={FadeInDown.duration(340).delay(Math.min(order, 6) * 45)}
      style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ver el reporte de ${post.name || 'una mascota sin nombre'}`}
        onPress={() => router.push({ pathname: '/publicacion/[id]', params: { id: post.id } })}
        style={styles.cardContent}>
        <Photo
          path={post.photoPath}
          label={`Foto de ${name}`}
          icon="huella"
          iconSize={56}
          style={styles.photo}
        />
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.detail}>{capitalize(detail)}</Text>
        <Text style={styles.detail}>Se perdió {describeElapsed(post.lostAt)}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.texto, fontSize: 16, lineHeight: 23, color: colors.tintaSuave },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
  cardContent: { padding: 8, paddingBottom: 14, gap: 4 },
  photo: { height: 132, borderRadius: 20 },
  name: { paddingHorizontal: 4, fontFamily: fonts.titulo, fontSize: 20, color: colors.tinta },
  detail: {
    paddingHorizontal: 4,
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 20,
    color: colors.tintaSuave,
  },
});
