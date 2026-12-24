import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterSheet } from '@/components/filter-sheet';
import { IconButton } from '@/components/icon-button';
import { LoadState } from '@/components/load-state';
import { LoadFailure, MessageCard, NoResults, OfflineNotice } from '@/components/map-messages';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { StatusBadge } from '@/components/status-badge';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { setMapFilters } from '@/lib/map-filters';
import {
  describeCount,
  describeDistance,
  isFiltered,
  searchPosts,
  sortPosts,
  type NearbyPost,
  type Order,
} from '@/lib/nearby';
import { describePet, getPostTitle, getStatusLabel } from '@/lib/pet-text';
import { useSession } from '@/lib/session';
import { describeElapsed } from '@/lib/time-text';
import { useNearby } from '@/lib/use-nearby';
import { useNow } from '@/lib/use-now';

/** MAP-08: los mismos reportes del mapa, en lista y con búsqueda. */
export default function BuscarScreen() {
  const router = useRouter();
  /** `vi`: la persona llegó desde "La vi pasar". */
  const { para } = useLocalSearchParams<{ para?: string }>();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const uid = useSession().user?.uid;
  const { filters, all, visible, position, location, staleSince, ...nearby } = useNearby();
  const [text, setText] = useState('');
  const [chosenOrder, setOrder] = useState<Order>('cerca');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const order = position ? chosenOrder : 'recientes';
  const results = visible && sortPosts(searchPosts(visible, text), order);

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <IconButton
          icon="volver"
          label="Volver"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <TextInput
          accessibilityLabel="Buscar"
          placeholder="Nombre, raza, color o barrio"
          placeholderTextColor={colors.textoGuia}
          value={text}
          onChangeText={setText}
          autoCorrect={false}
          returnKeyType="search"
          style={styles.input}
        />
        <IconButton icon="mapa" label="Ver en el mapa" onPress={() => router.dismissTo('/mapa')} />
      </View>
      <View style={styles.orders}>
        <OrderButton
          label="Más cerca"
          selected={order === 'cerca'}
          disabled={!position}
          onPress={() => setOrder('cerca')}
        />
        <OrderButton
          label="Más recientes"
          selected={order === 'recientes'}
          onPress={() => setOrder('recientes')}
        />
        <IconButton
          icon="filtros"
          label="Filtros"
          active={isFiltered(filters)}
          onPress={() => setFiltersOpen(true)}
          style={styles.filters}
        />
      </View>

      <FlatList
        data={results ?? []}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.md }]}
        renderItem={({ item }) => <PostRow post={item} own={item.ownerId === uid} now={now} />}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            {staleSince ? <OfflineNotice since={staleSince} /> : null}
            {para === 'vi' ? (
              <Tip icon="ojo" color={colors.turquesaClaro}>
                Abre el reporte de la mascota que viste y toca “La vi” o “Lo vi”.
              </Tip>
            ) : null}
            {results?.length ? (
              <Text accessibilityLiveRegion="polite" style={styles.count}>
                {describeCount(results)}
                {position ? ` a menos de ${filters.km} km` : ' en toda la ciudad'}
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !all || location === 'buscando' ? (
            nearby.failed && !all ? (
              <LoadFailure offline={nearby.offline} onRetry={nearby.retry} />
            ) : (
              <LoadState failed={false} />
            )
          ) : visible?.length ? (
            <MessageCard
              title="No encontramos esa mascota"
              text={`Ningún reporte${position ? ` a menos de ${filters.km} km` : ''} coincide con “${text.trim()}”. Prueba con menos palabras o cambia los filtros.`}
            />
          ) : (
            <NoResults posts={all} filters={filters} onChange={setMapFilters} />
          )
        }
      />

      <FilterSheet
        visible={filtersOpen}
        filters={filters}
        posts={all ?? []}
        located={position !== null}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFiltersOpen(false);
          setMapFilters(next);
        }}
      />
    </View>
  );
}

type OrderButtonProps = {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
};

function OrderButton({ label, selected, disabled = false, onPress }: OrderButtonProps) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      aria-pressed={selected}
      disabled={disabled}
      onPress={onPress}
      style={[styles.order, selected && styles.orderSelected, disabled && styles.orderDisabled]}>
      <Text style={[styles.orderText, selected && styles.orderTextSelected]}>{label}</Text>
    </Press>
  );
}

function PostRow({ post, own, now }: { post: NearbyPost; own: boolean; now: Date }) {
  const router = useRouter();
  const name = getPostTitle(post);
  const distance = post.distance === null ? '' : `A ${describeDistance(post.distance)}, `;
  const elapsed = describeElapsed(post.lostAt, now);
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`Ver el reporte de ${post.name || (post.status === 'encontrada' ? 'una mascota encontrada' : 'una mascota sin nombre')}`}
      onPress={() => router.push({ pathname: '/publicacion/[id]', params: { id: post.id } })}
      style={styles.row}>
      <Photo
        path={post.photoPath}
        label={post.name ? `Foto de ${post.name}` : 'Foto de la mascota'}
        icon="huella"
        iconSize={40}
        style={styles.photo}
      />
      <View style={styles.rowText}>
        <View style={styles.rowHeading}>
          <Text style={styles.name}>{name}</Text>
          {own ? (
            <Text style={styles.own}>Tuya</Text>
          ) : (
            <StatusBadge status={post.status}>{getStatusLabel(post)}</StatusBadge>
          )}
        </View>
        <Text style={styles.detail}>
          {describePet(post)}. {distance}
          {elapsed}
        </Text>
        {post.place ? (
          <Text numberOfLines={1} style={styles.detail}>
            {post.place}
          </Text>
        ) : null}
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.hueso },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.bordeCampo,
    borderRadius: 20,
    backgroundColor: colors.blanco,
    fontFamily: fonts.textoSemi,
    fontSize: 16,
    color: colors.tinta,
  },
  orders: { flexDirection: 'row', gap: 8, padding: spacing.md, paddingVertical: spacing.sm },
  order: {
    flexShrink: 1,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radius.boton,
    borderWidth: 1.5,
    borderColor: colors.bordeCampo,
    backgroundColor: colors.blanco,
    justifyContent: 'center',
  },
  orderSelected: { backgroundColor: colors.verdeProfundo, borderColor: colors.verdeProfundo },
  orderDisabled: { backgroundColor: colors.borde, borderColor: colors.borde },
  orderText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  orderTextSelected: { color: colors.blanco },
  filters: { marginLeft: 'auto' },
  list: { paddingHorizontal: spacing.md, gap: spacing.sm },
  listHeader: { gap: spacing.sm },
  count: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tintaSuave },
  row: {
    padding: 10,
    gap: 14,
    borderRadius: 26,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  photo: { width: 84, height: 84, borderRadius: 20 },
  rowText: { flex: 1, gap: 3 },
  rowHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flex: 1, fontFamily: fonts.titulo, fontSize: 20, color: colors.tinta },
  own: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.turquesaClaro,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    color: colors.tinta,
  },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
});
