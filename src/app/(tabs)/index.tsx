import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnnouncementCard } from '@/components/announcement-card';
import { Icon } from '@/components/icon';
import { Logo } from '@/components/logo';
import { PetPhotos } from '@/components/pet-photos';
import { Photo } from '@/components/photo';
import { PostsMap } from '@/components/posts-map';
import { Press } from '@/components/press';
import { StillSearching } from '@/components/still-searching';
import { Tile } from '@/components/tile';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useAnnouncements } from '@/lib/announcement-list';
import { BUCARAMANGA } from '@/lib/location';
import { usePostMatches } from '@/lib/match-list';
import { isOffMap } from '@/lib/freshness';
import { enterFromBottom } from '@/lib/motion';
import { defaultFilters, getRegion } from '@/lib/nearby';
import { usePostNotices } from '@/lib/notice-list';
import { getStatusLabel } from '@/lib/pet-text';
import { usePets } from '@/lib/pets';
import { useMyPosts, type Post } from '@/lib/posts';
import { usePostSightings } from '@/lib/sighting-list';
import { describeElapsed } from '@/lib/time-text';
import { describeActivity } from '@/lib/trail';
import { useNearby } from '@/lib/use-nearby';
import { useNow } from '@/lib/use-now';

/** Kilómetros que se ven en el bloque del mapa. */
const NEAR_KM = 1.5;
const CITY_KM = 7;

/** MAP-01: panel de inicio con el mapa en vivo. */
export default function InicioScreen() {
  const insets = useSafeAreaInsets();
  const { data: pets } = usePets();
  const nearby = useNearby(defaultFilters);
  // Las propias aparte: también las que ya salieron del mapa.
  const { data: mine } = useMyPosts();
  const search = mine?.find((post) => post.status === 'perdida');

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.header}>
        <Logo />
        <Text accessibilityRole="header" style={styles.brand}>
          PawFinders
        </Text>
        <Link href="/buscar" asChild>
          <Press
            accessibilityRole="link"
            accessibilityLabel="Buscar mascotas"
            style={styles.search}>
            <Icon name="buscar" />
          </Press>
        </Link>
      </View>

      <MapTile {...nearby} />

      <View style={styles.row}>
        <Tile
          href="/publicar/mascota"
          icon="alerta"
          label="Perdí mi mascota"
          color={colors.amarillo}
        />
        <Tile
          href="/publicar"
          icon="ojo"
          label="Vi o encontré una mascota"
          color={colors.turquesa}
        />
      </View>
      {mine?.map((post) => (
        <StillSearching key={post.id} post={post} urgentOnly />
      ))}
      {search ? <SearchTile post={search} /> : null}
      <View style={styles.row}>
        <Tile
          href="/mis-mascotas"
          icon="huella"
          label="Mis mascotas"
          color={colors.turquesaClaro}
          media={pets?.length ? <PetPhotos pets={pets} /> : undefined}
        />
        <Tile
          href="/ayuda"
          icon="ayuda"
          label="Ayuda y emergencias"
          color={colors.blanco}
          iconBackground={colors.turquesaClaro}
        />
      </View>
      <News />
    </ScrollView>
  );
}

function describeNearby({ visible, position, location, failed }: ReturnType<typeof useNearby>) {
  if (!visible) return failed ? 'Ver el mapa' : 'Cargando reportes…';
  if (location === 'buscando') return 'Buscando tu ubicación…';
  const lost = visible.filter(({ status }) => status === 'perdida').length;
  const place = position ? `a menos de ${defaultFilters.km} km` : 'en la ciudad';
  return `${lost || 'Ninguna'} perdida${lost > 1 ? 's' : ''} ${place}`;
}

function MapTile(nearby: ReturnType<typeof useNearby>) {
  const { visible, position, staleSince } = nearby;
  const region = position ? getRegion(position.coords, NEAR_KM) : getRegion(BUCARAMANGA, CITY_KM);
  return (
    <Link href="/mapa" asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${describeNearby(nearby)}. Abrir el mapa`}
        style={styles.map}>
        <PostsMap
          // El mapa se abre de nuevo, ya centrado, cuando se sabe dónde está la persona.
          key={position ? 'cerca' : 'ciudad'}
          posts={visible ?? []}
          initialRegion={region}
          position={position}
          offline={staleSince !== null}
          padding={{ top: 0, right: 0, bottom: 64, left: 0 }}
          label="Mapa con las mascotas perdidas cerca"
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.mapLabel}>
          <Text style={styles.mapText}>{describeNearby(nearby)}</Text>
          <Icon name="flecha" size={20} />
        </View>
      </Pressable>
    </Link>
  );
}

/** El anuncio más reciente. Va de último: primero están las mascotas perdidas. */
function News() {
  const { data, isUnread } = useAnnouncements();
  if (!data?.length) return null;
  const [latest] = data;
  return (
    <View style={styles.news}>
      <View style={styles.newsHeader}>
        <Text accessibilityRole="header" style={styles.newsTitle}>
          Eventos y noticias
        </Text>
        {data.length > 1 ? (
          <Link href="/anuncios" asChild>
            <Press accessibilityRole="link" style={styles.newsAll}>
              <Text style={styles.newsAllText}>Ver los {data.length}</Text>
            </Press>
          </Link>
        ) : null}
      </View>
      <AnnouncementCard announcement={latest} unread={isUnread(latest.id)} />
    </View>
  );
}

/** Reporte activo de la persona. Abre el panel de búsqueda. */
function SearchTile({ post }: { post: Post }) {
  const now = useNow();
  const { data: notices = [] } = usePostNotices(post.id);
  const { data: sightings = [] } = usePostSightings(post.id);
  const { data: matches } = usePostMatches(post.id);
  const activity = describeActivity(notices, sightings, matches);
  return (
    <Animated.View entering={enterFromBottom}>
      <Link href={{ pathname: '/publicacion/[id]/busqueda', params: { id: post.id } }} asChild>
        <Press accessibilityRole="link" style={styles.searchTile}>
          <Photo
            path={post.photoPath}
            label={post.name ? `Foto de ${post.name}` : 'Foto de tu mascota'}
            icon="huella"
            style={styles.searchPhoto}
          />
          <View style={styles.searchText}>
            <Text style={styles.searchName}>Buscas a {post.name || 'tu mascota'}</Text>
            <Text style={styles.searchDetail}>
              {activity
                ? `Tienes ${activity}`
                : isOffMap(post, now)
                  ? 'Fuera del mapa. Ábrelo para volver a mostrarlo'
                  : `${getStatusLabel(post)} ${describeElapsed(post.lostAt, now)}`}
            </Text>
          </View>
          <Icon name="flecha" color={colors.blanco} />
        </Press>
      </Link>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  brand: { flex: 1, fontFamily: fonts.titulo, fontSize: 26, color: colors.verdeProfundo },
  search: {
    width: 48,
    height: 48,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', gap: spacing.sm },
  map: {
    height: 226,
    borderRadius: radius.bloque,
    overflow: 'hidden',
    backgroundColor: colors.turquesaClaro,
  },
  mapLabel: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mapText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  news: { marginTop: 4, gap: 4 },
  newsHeader: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  newsTitle: { flex: 1, fontFamily: fonts.titulo, fontSize: 21, color: colors.tinta },
  newsAll: { minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' },
  newsAllText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.verdeProfundo },
  searchTile: {
    padding: spacing.sm,
    gap: 14,
    borderRadius: radius.bloque,
    backgroundColor: colors.verdeProfundo,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchPhoto: { width: 76, height: 76, borderRadius: 20 },
  searchText: { flex: 1, gap: 3 },
  searchName: { fontFamily: fonts.titulo, fontSize: 21, color: colors.blanco },
  searchDetail: { fontFamily: fonts.textoSemi, fontSize: 15, color: colors.blanco },
});
