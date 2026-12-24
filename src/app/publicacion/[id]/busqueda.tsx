import { Link, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { PostMissing } from '@/components/post-missing';
import { Press } from '@/components/press';
import { StatusBadge } from '@/components/status-badge';
import { StillSearching } from '@/components/still-searching';
import { TrailMap } from '@/components/trail-map';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { firstSteps, useFirstSteps } from '@/lib/first-steps';
import { usePostMatches } from '@/lib/match-list';
import { describeMatches, getOpenMatches, isMatchUnread } from '@/lib/match-text';
import { enterInOrder } from '@/lib/motion';
import { usePostNotices } from '@/lib/notice-list';
import { capitalize, isNoticeUnread } from '@/lib/notice-text';
import type { Notice } from '@/lib/notices';
import { matchSex } from '@/lib/pet-text';
import { usePost, type Post } from '@/lib/posts';
import { useSession } from '@/lib/session';
import { usePostSightings } from '@/lib/sighting-list';
import { describeElapsed } from '@/lib/time-text';
import { buildTrail, describeClues } from '@/lib/trail';
import { useNow } from '@/lib/use-now';

/** BUS-02: todo lo que el dueño necesita mientras busca. */
export default function BusquedaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.ownerId !== uid || post.status !== 'perdida') {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <SearchPanel post={post} />;
}

function SearchPanel({ post }: { post: Post }) {
  const router = useRouter();
  const now = useNow();
  const { data: notices } = usePostNotices(post.id);
  const { data: sightings } = usePostSightings(post.id);
  const { data: matches } = usePostMatches(post.id);
  const similar = getOpenMatches(matches);
  const newSimilar = similar.filter(isMatchUnread).length;
  const { done } = useFirstSteps(post.id);
  const params = { id: post.id };
  const trail = buildTrail(post, sightings ?? [], notices ?? []);
  const clues = sightings?.length ?? 0;
  const newClues = sightings?.filter(({ openedAt }) => !openedAt).length ?? 0;
  const loaded = notices && sightings;
  const trailText = !loaded
    ? 'Recorrido'
    : clues > 0
      ? `Recorrido: ${describeClues(clues)}`
      : 'Recorrido: sin pistas todavía';

  return (
    <AccountScreen
      title={`Buscas a ${post.name || 'tu mascota'}`}
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      action={{
        icon: 'editar',
        label: 'Editar reporte',
        onPress: () => router.push({ pathname: '/publicacion/[id]/editar', params }),
      }}
      footer={
        <Button
          label={`Ya ${matchSex(post.sex, 'la')} encontré`}
          onPress={() => router.push({ pathname: '/publicacion/[id]/cerrar', params })}
        />
      }>
      <StillSearching post={post} />
      <View style={styles.grid}>
        <View style={styles.row}>
          <Block half order={0}>
            <Link href={{ pathname: '/publicacion/[id]', params }} asChild>
              <Press
                accessibilityRole="link"
                accessibilityLabel="Ver mi reporte"
                style={styles.photoTile}>
                <Photo
                  path={post.photoPath}
                  label={post.name ? `Foto de ${post.name}` : 'Foto de tu mascota'}
                  icon="huella"
                  iconSize={72}
                  style={StyleSheet.absoluteFill}
                />
                <StatusBadge status={post.status}>
                  {capitalize(describeElapsed(post.lostAt, now))}
                </StatusBadge>
              </Press>
            </Link>
          </Block>
          <Block half order={1}>
            <NoticesTile postId={post.id} notices={notices} sex={post.sex} />
          </Block>
        </View>

        <Block order={2}>
          <Link href={{ pathname: '/publicacion/[id]/coincidencias', params }} asChild>
            <Press
              accessibilityRole="link"
              style={StyleSheet.flatten([styles.radius, similar.length > 0 && styles.similar])}>
              <View style={[styles.icon, similar.length > 0 && styles.iconLight]}>
                <Icon name="huella" />
              </View>
              <View style={styles.radiusText}>
                <Text style={styles.radiusTitle}>
                  {similar.length > 0
                    ? capitalize(describeMatches(similar.length))
                    : 'Encontradas parecidas'}
                </Text>
                <Text style={[styles.tileText, similar.length > 0 && styles.dark]}>
                  {similar.length > 0
                    ? `Mira si alguna es ${post.name || 'tu mascota'}${newSimilar > 0 ? `. ${capitalize(describeNew(newSimilar))}` : ''}`
                    : 'Ninguna por ahora. Te avisamos si aparece'}
                </Text>
              </View>
              <Icon name="flecha" size={20} />
            </Press>
          </Link>
        </Block>

        <Block order={3}>
          <Link href={{ pathname: '/publicacion/[id]/recorrido', params }} asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`${trailText}${newClues > 0 ? `, ${describeNew(newClues)}` : ''}`}
              style={styles.trail}>
              <TrailMap
                post={post}
                trail={trail}
                padding={{ top: 60, right: 0, bottom: 56, left: 0 }}
                label="Mapa con el recorrido"
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.trailLabels}>
                <Text style={styles.trailText}>{trailText}</Text>
                {newClues > 0 ? (
                  <Text style={[styles.trailText, styles.trailNew]}>{describeNew(newClues)}</Text>
                ) : null}
              </View>
            </Pressable>
          </Link>
        </Block>

        <View style={styles.row}>
          <Block half order={4}>
            <Link href={{ pathname: '/publicacion/[id]/cartel', params }} asChild>
              <Press
                accessibilityRole="link"
                style={StyleSheet.flatten([styles.tile, styles.poster])}>
                <View style={[styles.icon, styles.iconLight]}>
                  <Icon name="cartel" />
                </View>
                <View>
                  <Text style={styles.tileTitle}>Cartel con QR</Text>
                  <Text style={styles.tileText}>Para WhatsApp o imprimir</Text>
                </View>
              </Press>
            </Link>
          </Block>
          <Block half order={5}>
            <Link href={{ pathname: '/publicacion/[id]/pasos', params }} asChild>
              <Press accessibilityRole="link" style={styles.tile}>
                <View style={styles.icon}>
                  <Icon name="lista" />
                </View>
                <View>
                  <Text style={styles.tileTitle}>Primeros pasos</Text>
                  <Text style={styles.tileText}>
                    {done.length} de {firstSteps.length} listos
                  </Text>
                </View>
              </Press>
            </Link>
          </Block>
        </View>

        <Block order={6}>
          <Link href={{ pathname: '/publicacion/[id]/radio', params }} asChild>
            <Press accessibilityRole="link" style={styles.radius}>
              <View style={styles.icon}>
                <Icon name="avisos" />
              </View>
              <View style={styles.radiusText}>
                <Text style={styles.radiusTitle}>Avisar a quienes estén cerca</Text>
                <Text style={styles.tileText}>Hasta {post.alertKm} km a la redonda</Text>
              </View>
              <Icon name="flecha" size={20} />
            </Press>
          </Link>
        </Block>
      </View>
    </AccountScreen>
  );
}

const describeNew = (amount: number) => `${amount} nueva${amount === 1 ? '' : 's'}`;

type BlockProps = { order: number; half?: boolean; children: ReactNode };

/** Los bloques entran uno tras otro. `half`: va al lado de otro y ocupa la mitad del ancho. */
function Block({ order, half = false, children }: BlockProps) {
  return (
    <Animated.View entering={enterInOrder(order)} style={half && styles.half}>
      {children}
    </Animated.View>
  );
}

type NoticesTileProps = { postId: string; notices: Notice[] | undefined; sex: Post['sex'] };

/** Avisos de quienes dicen tenerla. */
function NoticesTile({ postId, notices, sex }: NoticesTileProps) {
  const unread = notices?.filter(isNoticeUnread).length ?? 0;
  const amount = unread || (notices?.length ?? 0);
  const word = `aviso${amount === 1 ? '' : 's'}`;
  const label = unread > 0 ? `${word} nuevo${unread === 1 ? '' : 's'}` : word;
  return (
    <Link href={{ pathname: '/publicacion/[id]/avisos', params: { id: postId } }} asChild>
      <Press
        accessibilityRole="link"
        accessibilityLabel={notices ? `${amount} ${label}` : 'Avisos'}
        style={StyleSheet.flatten([styles.notices, amount === 0 && styles.noticesEmpty])}>
        <Text style={[styles.amount, amount === 0 && styles.dark]}>{notices ? amount : '…'}</Text>
        <View>
          <Text style={[styles.noticesTitle, amount === 0 && styles.dark]}>{label}</Text>
          <Text style={[styles.noticesText, amount === 0 && styles.dark]}>
            {amount > 0
              ? `Alguien dice que ${matchSex(sex, 'la')} tiene`
              : `Aquí verás si alguien ${matchSex(sex, 'la')} tiene`}
          </Text>
        </View>
      </Press>
    </Link>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  photoTile: {
    flex: 1,
    minHeight: 190,
    padding: spacing.md,
    borderRadius: radius.bloque,
    overflow: 'hidden',
    backgroundColor: colors.turquesaClaro,
    justifyContent: 'flex-end',
  },
  notices: {
    flex: 1,
    minHeight: 190,
    padding: spacing.md,
    borderRadius: radius.bloque,
    backgroundColor: colors.verdeProfundo,
    justifyContent: 'space-between',
  },
  noticesEmpty: { backgroundColor: colors.blanco },
  dark: { color: colors.tinta },
  amount: { fontFamily: fonts.titulo, fontSize: 64, lineHeight: 70, color: colors.blanco },
  noticesTitle: { fontFamily: fonts.titulo, fontSize: 22, lineHeight: 26, color: colors.blanco },
  noticesText: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.blanco },
  trail: { height: 220, borderRadius: radius.bloque, overflow: 'hidden' },
  trailLabels: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    gap: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  trailText: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.blanco,
    fontFamily: fonts.textoFuerte,
    fontSize: 16,
    color: colors.tinta,
  },
  trailNew: { backgroundColor: colors.amarillo },
  tile: {
    flex: 1,
    minHeight: 140,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    justifyContent: 'space-between',
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  poster: { backgroundColor: colors.amarilloClaro },
  iconLight: { backgroundColor: colors.blanco },
  tileTitle: { fontFamily: fonts.titulo, fontSize: 21, lineHeight: 24, color: colors.tinta },
  tileText: {
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 20,
    color: colors.tintaSuave,
  },
  radius: {
    padding: 10,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  similar: { backgroundColor: colors.amarillo },
  radiusText: { flex: 1 },
  radiusTitle: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 21, color: colors.tinta },
});
