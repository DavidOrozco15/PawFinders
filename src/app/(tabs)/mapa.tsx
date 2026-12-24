import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FilterSheet } from '@/components/filter-sheet';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LocationSheet } from '@/components/location-sheet';
import {
  LoadFailure,
  MessageCard,
  NoResults,
  Notice,
  NoticeStrong,
  OfflineNotice,
} from '@/components/map-messages';
import { Photo } from '@/components/photo';
import { PostsMap } from '@/components/posts-map';
import { Press } from '@/components/press';
import { StatusBadge } from '@/components/status-badge';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { BUCARAMANGA, type Position } from '@/lib/location';
import { setMapFilters } from '@/lib/map-filters';
import { enterFromBottom, enterFromTop, leaveToBottom, leaveToTop } from '@/lib/motion';
import {
  areTogether,
  defaultFilters,
  describeCount,
  describeDistance,
  getRegion,
  getRegionAround,
  type Filters,
  type NearbyPost,
  type Region,
} from '@/lib/nearby';
import { describePet, getPostTitle, getStatusLabel, matchSex } from '@/lib/pet-text';
import { useSession } from '@/lib/session';
import { createStoredValue } from '@/lib/stored-value';
import { describeElapsed } from '@/lib/time-text';
import { useNearby } from '@/lib/use-nearby';
import { useNow } from '@/lib/use-now';
import { refreshPosition } from '@/lib/user-position';

/** Kilómetros que se ven alrededor de la persona. Con más, los marcadores cercanos se juntan. */
const NEAR_KM = 2;
/** Kilómetros que se ven alrededor del centro si no se sabe dónde está la persona. */
const CITY_KM = 7;
/** Kilómetros que se ven alrededor de un reporte al ir hasta él. */
const POST_KM = 0.6;
/** MAP-10 y REN-04. */
const GOOD_ACCURACY = 10;
/** El GPS empieza impreciso y mejora en unos segundos: antes de este plazo no se avisa. */
const ACCURACY_DELAY = 8_000;
const NEW_POST_TIME = 5_000;

/** Ya se explicó para qué es la ubicación. No se vuelve a preguntar sola. */
const locationAsked = createStoredValue('ubicacion-explicada', false);
// Con este nombre, el compilador de React sabe que es un hook.
const useLocationAsked = locationAsked.use;

/**
 * MAP-02 a MAP-10: mapa completo con los reportes en vivo. Con `id` abre en ese reporte, y `vez`
 * cambia en cada visita para poder volver al mismo.
 */
export default function MapaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const uid = useSession().user?.uid ?? '';
  const nearby = useNearby();
  const { filters, all, visible, position, location, staleSince } = nearby;

  const [initialRegion] = useState(() =>
    position ? getRegion(position.coords, NEAR_KM) : getRegion(BUCARAMANGA, CITY_KM),
  );
  const [target, setTarget] = useState<Region | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);

  // La primera ubicación centra el mapa, salvo que la persona ya lo haya movido.
  const [centered, setCentered] = useState(position !== null);
  if (position && !centered) {
    setCentered(true);
    setTarget(getRegion(position.coords, NEAR_KM));
  }

  const asked = useLocationAsked();
  const firstAsk = location === 'sin-permiso' && asked.loaded && !asked.value;
  const closeAsk = () => {
    setAskOpen(false);
    locationAsked.save(uid, true);
  };

  const goTo = (post: NearbyPost) => {
    setTarget(getRegion(post.location, POST_KM));
    setSelectedId(post.id);
  };

  const { id: askedId, vez } = useLocalSearchParams<{ id?: string; vez?: string }>();
  const [opened, setOpened] = useState<string | null>(null);
  const askedPost = vez && vez !== opened && all?.find(({ id }) => id === askedId);
  if (askedPost) {
    setOpened(vez);
    setCentered(true);
    goTo(askedPost);
  }

  // Un reporte abierto desde otra pantalla se ve aunque los filtros lo dejen por fuera.
  const selected = all?.find(({ id }) => id === selectedId);
  const shown = visible ?? [];
  const news = useNewPosts(all, visible, uid);

  const applyFilters = (next: Filters) => {
    setFiltersOpen(false);
    setSelectedId(null);
    setMapFilters(next);
    if (position && next.km !== filters.km) setTarget(getRegion(position.coords, next.km));
  };

  const openCluster = (posts: NearbyPost[]) => {
    const places = posts.map((post) => post.location);
    if (areTogether(places)) router.push('/buscar');
    else setTarget(getRegionAround(places));
  };

  const locate = () => {
    if (position) setTarget(getRegion(position.coords, NEAR_KM));
    else if (location === 'sin-permiso') setAskOpen(true);
    else refreshPosition();
  };

  if (!all && nearby.failed) {
    return (
      <ScrollView contentContainerStyle={[styles.failure, { paddingTop: insets.top + spacing.md }]}>
        <LoadFailure offline={nearby.offline} onRetry={nearby.retry} />
        <PublishRow />
      </ScrollView>
    );
  }

  const empty = all && visible?.length === 0 && location !== 'buscando';
  return (
    <View style={styles.root}>
      <PostsMap
        interactive
        posts={selected && !shown.includes(selected) ? [...shown, selected] : shown}
        initialRegion={initialRegion}
        target={target}
        position={position}
        selectedId={selected?.id}
        onSelect={(post) => setSelectedId(post.id)}
        onSelectCluster={openCluster}
        onPressEmpty={() => setSelectedId(null)}
        onDrag={() => setCentered(true)}
        offline={staleSince !== null}
        padding={{ top: insets.top + 64, right: 0, bottom: 136, left: 0 }}
        label="Mapa con las mascotas perdidas y encontradas"
        style={StyleSheet.absoluteFill}
      />

      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <View pointerEvents="box-none" style={styles.topRow}>
          <FilterButton
            icon
            label={describeKindFilter(filters)}
            active={filters.species !== null || filters.status !== null}
            onPress={() => setFiltersOpen(true)}
          />
          <FilterButton
            label={position ? `A ${filters.km} km` : 'Toda la ciudad'}
            active={position !== null && filters.km !== defaultFilters.km}
            onPress={() => setFiltersOpen(true)}
          />
          <IconButton
            icon="lista"
            label="Ver como lista"
            onPress={() => router.push('/buscar')}
            style={[styles.floating, styles.list]}
          />
        </View>
        {staleSince ? (
          <OfflineNotice since={staleSince} />
        ) : position ? (
          <AccuracyNotice position={position} />
        ) : null}
        {news.posts.length > 0 ? (
          <NewPostNotice
            posts={news.posts}
            onOpen={() => {
              goTo(news.posts[0]);
              news.dismiss();
            }}
          />
        ) : null}
      </View>

      <View pointerEvents="box-none" style={styles.bottom}>
        {selected ? (
          <PostCard
            post={selected}
            own={selected.ownerId === uid}
            onClose={() => setSelectedId(null)}
          />
        ) : (
          <>
            <View pointerEvents="box-none" style={styles.countRow}>
              <Text accessibilityLiveRegion="polite" style={[styles.count, styles.floating]}>
                {!visible
                  ? 'Cargando reportes…'
                  : location === 'buscando'
                    ? 'Buscando tu ubicación…'
                    : describeCount(visible)}
              </Text>
              <IconButton
                icon="ubicacion"
                label="Centrar en mi ubicación"
                onPress={locate}
                style={styles.floating}
              />
            </View>
            {empty ? (
              <NoResults posts={all} filters={filters} onChange={applyFilters} />
            ) : location === 'sin-permiso' && !firstAsk ? (
              <MessageCard
                title="No sabemos dónde estás"
                text="Mostramos toda Bucaramanga y no podemos filtrar por distancia.">
                <Button
                  label="Usar mi ubicación"
                  icon={<Icon name="ubicacion" color={colors.blanco} />}
                  onPress={() => setAskOpen(true)}
                />
              </MessageCard>
            ) : location === 'apagada' ? (
              <MessageCard
                title="No encontramos tu ubicación"
                text="Revisa que la ubicación del teléfono esté encendida. Mientras tanto mostramos toda Bucaramanga.">
                <Button label="Intentar otra vez" onPress={refreshPosition} />
              </MessageCard>
            ) : null}
            <PublishRow />
          </>
        )}
      </View>

      <FilterSheet
        visible={filtersOpen}
        filters={filters}
        posts={all ?? []}
        located={position !== null}
        onClose={() => setFiltersOpen(false)}
        onApply={applyFilters}
      />
      <LocationSheet
        reason="cerca"
        visible={askOpen || firstAsk}
        onClose={closeAsk}
        onAllowed={() => {
          closeAsk();
          refreshPosition();
        }}
      />
    </View>
  );
}

const speciesNames = { perro: 'Perros', gato: 'Gatos', otra: 'Otros' } as const;
const statusNames = { perdida: 'Perdidas', encontrada: 'Encontradas' } as const;

const describeKindFilter = ({ species, status }: Filters) =>
  [species && speciesNames[species], status && statusNames[status]].filter(Boolean).join(', ') ||
  'Todas';

type FilterButtonProps = { icon?: boolean; label: string; active: boolean; onPress: () => void };

function FilterButton({ icon = false, label, active, onPress }: FilterButtonProps) {
  const color = active ? colors.blanco : colors.tinta;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`Filtros: ${label}`}
      onPress={onPress}
      style={[styles.filter, styles.floating, active && styles.filterActive]}>
      {icon ? <Icon name="filtros" size={22} color={color} /> : null}
      <Text numberOfLines={1} style={[styles.filterText, { color }]}>
        {label}
      </Text>
    </Press>
  );
}

/** MAP-07: reportes de otras personas que llegaron con el mapa abierto. */
function useNewPosts(
  all: NearbyPost[] | undefined,
  visible: NearbyPost[] | undefined,
  uid: string,
) {
  const [seenUntil, setSeenUntil] = useState<number | null>(null);
  const newest = Math.max(0, ...(all ?? []).map(({ createdAt }) => createdAt.getTime()));
  if (all && seenUntil === null) setSeenUntil(newest);
  const posts = (visible ?? []).filter(
    ({ ownerId, createdAt }) =>
      seenUntil !== null && createdAt.getTime() > seenUntil && ownerId !== uid,
  );
  const latest = posts[0]?.id;

  useEffect(() => {
    if (!latest) return;
    const timer = setTimeout(() => setSeenUntil(newest), NEW_POST_TIME);
    return () => clearTimeout(timer);
  }, [latest, newest]);

  return { posts, dismiss: () => setSeenUntil(newest) };
}

function NewPostNotice({ posts, onOpen }: { posts: NearbyPost[]; onOpen: () => void }) {
  const [{ distance }] = posts;
  const place = distance === null ? '' : ` a ${describeDistance(distance)}`;
  return (
    <Animated.View entering={enterFromTop} exiting={leaveToTop} accessibilityLiveRegion="polite">
      <Press accessibilityRole="button" onPress={onOpen} style={styles.news}>
        <Text style={styles.newsText}>
          {posts.length === 1 ? `Nuevo reporte${place}` : `${posts.length} reportes nuevos`}
        </Text>
        <Text style={[styles.newsText, styles.newsAction]}>Ver</Text>
      </Press>
    </Animated.View>
  );
}

/** MAP-10. */
function AccuracyNotice({ position }: { position: Position }) {
  const [closed, setClosed] = useState(false);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), ACCURACY_DELAY);
    return () => clearTimeout(timer);
  }, []);
  if (closed || !waited || position.accuracy <= GOOD_ACCURACY) return null;
  const error =
    position.accuracy < 1000
      ? `${Math.round(position.accuracy)} m`
      : describeDistance(position.accuracy);
  return (
    <Notice icon="ubicacion" onClose={() => setClosed(true)}>
      <NoticeStrong>Tu ubicación no es exacta: puede fallar por {error}.</NoticeStrong> Sal a un
      lugar abierto para mejorarla.
    </Notice>
  );
}

/** MAP-05. */
function PostCard({ post, own, onClose }: { post: NearbyPost; own: boolean; onClose: () => void }) {
  const router = useRouter();
  const now = useNow();
  const distance = post.distance === null ? '' : ` A ${describeDistance(post.distance)} de ti.`;
  return (
    <Animated.View entering={enterFromBottom} exiting={leaveToBottom} style={styles.card}>
      <View style={styles.cardRow}>
        <Photo
          path={post.photoPath}
          label={post.name ? `Foto de ${post.name}` : 'Foto de la mascota'}
          icon="huella"
          iconSize={48}
          style={styles.cardPhoto}
        />
        <View style={styles.cardText}>
          <View style={styles.cardHeading}>
            <Text accessibilityRole="header" style={styles.cardName}>
              {own && post.status === 'encontrada' ? 'Mascota encontrada' : getPostTitle(post)}
            </Text>
            <IconButton
              icon="equis"
              label="Cerrar tarjeta"
              onPress={onClose}
              style={styles.cardClose}
            />
          </View>
          <Text style={styles.cardDetail}>
            {describePet(post)}.{distance}
          </Text>
          <StatusBadge status={post.status}>
            {`${getStatusLabel(post)} ${describeElapsed(post.lostAt, now)}`}
          </StatusBadge>
        </View>
      </View>
      <View style={styles.cardButtons}>
        {!own && post.status === 'perdida' ? (
          <View style={styles.cardButton}>
            <Button
              label={`${matchSex(post.sex, 'La')} vi`}
              variant="suave"
              onPress={() =>
                router.push({ pathname: '/publicacion/[id]/vi', params: { id: post.id } })
              }
            />
          </View>
        ) : null}
        <View style={styles.cardButton}>
          <Button
            label={own ? 'Ver mi reporte' : 'Ver detalle'}
            onPress={() => router.push({ pathname: '/publicacion/[id]', params: { id: post.id } })}
          />
        </View>
      </View>
    </Animated.View>
  );
}

/** MAP-06: publicar siempre está a un toque. */
function PublishRow() {
  const router = useRouter();
  return (
    <View style={styles.publishRow}>
      <View style={styles.publish}>
        <Button
          label="Publicar mascota perdida"
          variant="urgente"
          icon={<Icon name="mas" />}
          onPress={() => router.push('/publicar/mascota')}
        />
      </View>
      <IconButton
        active
        icon="ojo"
        label="Vi o encontré una mascota"
        onPress={() => router.push('/publicar')}
        style={styles.seen}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.hueso },
  failure: {
    flexGrow: 1,
    padding: spacing.md,
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  topRow: { flexDirection: 'row', gap: 8 },
  floating: { borderWidth: 1, borderColor: colors.borde },
  list: { marginLeft: 'auto' },
  filter: {
    flexShrink: 1,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    gap: 8,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterActive: { backgroundColor: colors.verdeProfundo, borderColor: colors.verdeProfundo },
  filterText: { flexShrink: 1, fontFamily: fonts.textoFuerte, fontSize: 16 },
  news: {
    alignSelf: 'flex-start',
    minHeight: 48,
    paddingHorizontal: 18,
    gap: 14,
    borderRadius: radius.boton,
    backgroundColor: colors.tinta,
    flexDirection: 'row',
    alignItems: 'center',
  },
  newsText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.blanco },
  newsAction: { color: colors.amarillo },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.md,
    gap: spacing.sm,
  },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.blanco,
    fontFamily: fonts.textoFuerte,
    fontSize: 15,
    color: colors.tinta,
  },
  publishRow: { flexDirection: 'row', gap: 10 },
  publish: { flex: 1 },
  seen: { width: 60, height: 56, borderRadius: 24 },
  card: {
    padding: spacing.sm,
    gap: spacing.sm,
    borderRadius: 30,
    backgroundColor: colors.blanco,
  },
  cardButtons: { flexDirection: 'row', gap: 10 },
  cardButton: { flex: 1 },
  cardRow: { flexDirection: 'row', gap: 14 },
  cardPhoto: { width: 108, height: 108, borderRadius: 22 },
  cardText: { flex: 1, gap: spacing.xs },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  cardName: { flex: 1, fontFamily: fonts.titulo, fontSize: 24, color: colors.tinta },
  cardClose: { marginVertical: -4 },
  cardDetail: {
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 20,
    color: colors.tintaSuave,
  },
});
