import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { HouseLogo } from '@/components/house-logo';
import { Icon } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { StillSearching } from '@/components/still-searching';
import { colors, fonts, spacing } from '@/constants/theme';
import { usePostClaims } from '@/lib/claim-list';
import { describeClaims } from '@/lib/claim-text';
import { usePostMatches } from '@/lib/match-list';
import { describeMatches, getOpenMatches, isMatchUnread } from '@/lib/match-text';
import { isOffMap } from '@/lib/freshness';
import { enterInOrder } from '@/lib/motion';
import { usePostNotices } from '@/lib/notice-list';
import { describeNotices, isNoticeUnread } from '@/lib/notice-text';
import { usePendingPosts, type PendingPost } from '@/lib/outbox';
import { getStatusLabel, isActive } from '@/lib/pet-text';
import { getMainPhoto } from '@/lib/photo-list';
import type { PhotoDraft } from '@/lib/photos';
import { isFoundDraft } from '@/lib/post-draft';
import { useMyPosts, type Post } from '@/lib/posts';
import { usePostSightings } from '@/lib/sighting-list';
import { describeDate, describeElapsed } from '@/lib/time-text';
import { describeClues } from '@/lib/trail';

/** BUS-01: reportes por enviar, activos y cerrados. */
export default function MisPublicacionesScreen() {
  const router = useRouter();
  const { data: posts, failed } = useMyPosts();
  const { pending } = usePendingPosts();
  // Si se envió pero la respuesta se perdió, ya aparece entre los publicados.
  const unsent = pending.filter(({ draft }) => !posts?.some(({ id }) => id === draft.id));
  const empty = posts?.length === 0 && unsent.length === 0;

  return (
    <AccountScreen
      title="Mis publicaciones"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/perfil')) }}
      footer={
        <>
          {empty ? (
            <Button label="Registrar mi mascota" onPress={() => router.push('/mascota/nueva')} />
          ) : null}
          <Button
            label="Publicar mascota perdida"
            variant="urgente"
            icon={<Icon name="mas" />}
            onPress={() => router.push('/publicar/mascota')}
          />
        </>
      }>
      {empty ? (
        <>
          <View style={styles.hero}>
            <HouseLogo background={colors.turquesa} height={140} />
          </View>
          <View style={styles.emptyText}>
            <Text accessibilityRole="header" style={styles.emptyTitle}>
              No has publicado ninguna mascota
            </Text>
            <Text style={styles.emptyDetail}>
              Ojalá no lo necesites. Registra a tu mascota ahora y, si algún día se pierde, la
              publicas en segundos.
            </Text>
          </View>
        </>
      ) : (
        <View style={styles.list}>
          {unsent.map((item) => (
            <PendingCard key={item.draft.id} item={item} />
          ))}
          {posts ? (
            posts.map((post, index) => <PostCard key={post.id} post={post} order={index} />)
          ) : (
            <LoadState failed={failed} />
          )}
        </View>
      )}
    </AccountScreen>
  );
}

/** Una mascota encontrada no tiene nombre. */
const FOUND_NAME = 'La que encontré';

const pendingDetails = {
  pendiente: 'Se publicará cuando vuelva internet',
  limite: 'Ya publicaste 2 ese día. Ábrelo para enviarlo',
  error: 'No se pudo publicar. Ábrelo para revisarlo',
} as const;

function PendingCard({ item: { draft, problem } }: { item: PendingPost }) {
  const router = useRouter();
  return (
    <View style={styles.card}>
      <Summary
        name={draft.name.trim() || (isFoundDraft(draft) ? FOUND_NAME : '')}
        photo={getMainPhoto(draft.photos)}
        status="Por enviar"
        color={colors.amarilloClaro}
        detail={pendingDetails[problem ?? 'pendiente']}
      />
      <Button
        label="Ver reporte por enviar"
        variant="suave"
        onPress={() => router.push({ pathname: '/publicar/pendiente', params: { id: draft.id } })}
      />
    </View>
  );
}

function PostCard({ post, order }: { post: Post; order: number }) {
  const router = useRouter();
  const params = { id: post.id };
  const open = () => router.push({ pathname: '/publicacion/[id]', params });
  const removed = post.status === 'retirada';
  const closed = !isActive(post);
  const found = post.status === 'encontrada' || post.returnedBy === 'familia';
  const { data: claims = [] } = usePostClaims(post.id);
  const { data: notices = [] } = usePostNotices(post.id);
  const { data: sightings = [] } = usePostSightings(post.id);
  const matches = getOpenMatches(usePostMatches(post.id).data);
  return (
    <Animated.View entering={enterInOrder(order)} style={styles.card}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={`Ver el reporte de ${post.name || (found ? 'la mascota que encontraste' : 'tu mascota')}`}
        onPress={open}>
        <Summary
          name={post.name || (found ? FOUND_NAME : '')}
          photo={{ path: post.photoPath, uri: null }}
          status={isOffMap(post) ? 'Fuera del mapa' : getStatusLabel(post)}
          color={
            removed
              ? colors.amarilloClaro
              : post.status === 'perdida'
                ? colors.amarillo
                : colors.verdeProfundo
          }
          textColor={removed || post.status === 'perdida' ? colors.tinta : colors.blanco}
          detail={
            removed
              ? 'Nadie más la ve. Ábrela para saber por qué'
              : closed
                ? `Cerrada el ${describeDate(post.closedAt ?? post.createdAt)}`
                : [
                    describeElapsed(post.lostAt).replace('hace', 'Hace'),
                    post.place,
                    sightings.length > 0 && describeClues(sightings.length),
                  ]
                    .filter(Boolean)
                    .join(', ')
          }
        />
      </Press>
      <StillSearching post={post} inCard />
      {notices.length > 0 ? (
        <Button
          label={`Ver ${describeNotices(notices)}`}
          variant={notices.some(isNoticeUnread) ? 'urgente' : 'suave'}
          icon={<Icon name="avisos" />}
          onPress={() => router.push({ pathname: '/publicacion/[id]/avisos', params })}
        />
      ) : null}
      {matches.length > 0 ? (
        <Button
          label={`Ver ${describeMatches(matches.length)}`}
          variant={matches.some(isMatchUnread) ? 'urgente' : 'suave'}
          icon={<Icon name="buscar" />}
          onPress={() => router.push({ pathname: '/publicacion/[id]/coincidencias', params })}
        />
      ) : null}
      {claims.length > 0 ? (
        <Button
          label={`Ver ${describeClaims(claims)}`}
          variant={claims.some(({ openedAt }) => !openedAt) ? 'urgente' : 'suave'}
          icon={<Icon name="escudo" />}
          onPress={() => router.push({ pathname: '/publicacion/[id]/reclamos', params })}
        />
      ) : null}
      {closed ? (
        <Button label="Ver reporte" variant="suave" onPress={open} />
      ) : (
        <View style={styles.buttons}>
          <View style={styles.button}>
            <Button
              label="Editar"
              variant="suave"
              onPress={() => router.push({ pathname: '/publicacion/[id]/editar', params })}
            />
          </View>
          <View style={styles.wideButton}>
            {found ? (
              <Button label="Ver publicación" onPress={open} />
            ) : (
              <Button
                label="Abrir panel"
                onPress={() => router.push({ pathname: '/publicacion/[id]/busqueda', params })}
              />
            )}
          </View>
        </View>
      )}
    </Animated.View>
  );
}

type SummaryProps = {
  name: string;
  photo: PhotoDraft;
  status: string;
  color: string;
  textColor?: string;
  detail: string;
};

function Summary({ name, photo, status, color, textColor = colors.tinta, detail }: SummaryProps) {
  return (
    <View style={styles.summary}>
      <Photo
        path={photo.path}
        uri={photo.uri}
        label={name ? `Foto de ${name}` : 'Foto del reporte'}
        icon="huella"
        iconSize={48}
        style={styles.photo}
      />
      <View style={styles.summaryText}>
        <Text style={styles.name}>{name || 'Sin nombre'}</Text>
        <Text style={[styles.status, { backgroundColor: color, color: textColor }]}>{status}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  card: { padding: spacing.sm, gap: spacing.sm, borderRadius: 30, backgroundColor: colors.blanco },
  summary: { flexDirection: 'row', gap: 14 },
  photo: { width: 104, height: 104, borderRadius: 20 },
  summaryText: { flex: 1, paddingTop: spacing.xs, gap: spacing.xs },
  name: { fontFamily: fonts.titulo, fontSize: 24, lineHeight: 28, color: colors.tinta },
  status: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: 15,
    overflow: 'hidden',
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
  },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1 },
  wideButton: { flex: 1.3 },
  hero: {
    height: 260,
    borderRadius: 28,
    backgroundColor: colors.turquesa,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { gap: spacing.sm },
  emptyTitle: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  emptyDetail: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
});
