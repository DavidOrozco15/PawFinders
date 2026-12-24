import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ConfirmDelete } from '@/components/confirm-delete';
import { FieldError } from '@/components/field-error';
import { IconButton } from '@/components/icon-button';
import { LoadState } from '@/components/load-state';
import { Intro, TextGroup } from '@/components/note';
import { PhotoGallery } from '@/components/photo-gallery';
import { PostMissing } from '@/components/post-missing';
import { Press } from '@/components/press';
import { ReportButton } from '@/components/report-button';
import { TrailDot } from '@/components/trail-dot';
import { TrailMap } from '@/components/trail-map';
import { colors, fonts, spacing } from '@/constants/theme';
import { usePostNotices } from '@/lib/notice-list';
import { matchSex } from '@/lib/pet-text';
import { usePost, type Post } from '@/lib/posts';
import { useSession } from '@/lib/session';
import { usePostSightings } from '@/lib/sighting-list';
import { deleteSighting, markSighting } from '@/lib/sightings';
import {
  buildTrail,
  countClues,
  describePoint,
  describeTrail,
  describeWhen,
  type TrailPoint,
} from '@/lib/trail';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';

/** BUS-03: las pistas en orden, en el mapa y en una lista. */
export default function RecorridoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.ownerId !== uid || post.status !== 'perdida') {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <Trail post={post} />;
}

/** Lo que la lista tapa del mapa. */
const OVERLAP = 28;

function Trail({ post }: { post: Post }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const focused = useIsFocused();
  const notices = usePostNotices(post.id);
  const sightings = usePostSightings(post.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Las que estaban sin ver al abrir: siguen marcadas como nuevas hasta salir. */
  const [fresh, setFresh] = useState<string[]>([]);

  const unopened = (sightings.data ?? []).filter(({ openedAt }) => !openedAt).map(({ id }) => id);
  if (unopened.some((id) => !fresh.includes(id))) {
    setFresh([...new Set([...fresh, ...unopened])]);
  }
  const unopenedIds = unopened.join();
  useEffect(() => {
    if (focused && unopenedIds) unopenedIds.split(',').forEach((id) => markSighting(id));
  }, [focused, unopenedIds]);

  const trail = buildTrail(post, sightings.data ?? [], notices.data ?? []);
  const loaded = sightings.data && notices.data;
  const selected = trail.find(({ id }) => id === selectedId);

  return (
    <View style={styles.root}>
      <TrailMap
        interactive
        post={post}
        trail={trail}
        target={selected?.location}
        padding={{ top: insets.top + 64, right: 0, bottom: OVERLAP + 8, left: 0 }}
        label="Mapa con el recorrido"
        style={styles.map}
      />
      {/* El mapa queda fijo, para verlo al tocar cualquier punto de la lista. */}
      <View style={styles.sheet}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}>
          {loaded ? (
            <TextGroup>
              <Text accessibilityRole="header" style={styles.title}>
                {describeTrail(trail, post.sex)}
              </Text>
              {countClues(trail) === 0 ? (
                <Intro>
                  Cuando alguien toque “{matchSex(post.sex, 'La')} vi” en tu reporte, aquí verás el
                  lugar, la hora y hacia dónde iba.
                </Intro>
              ) : (
                <Intro>Toca un punto para verlo de cerca en el mapa.</Intro>
              )}
            </TextGroup>
          ) : (
            <LoadState failed={sightings.failed || notices.failed} />
          )}
          <View style={styles.list}>
            {trail.toReversed().map((point, index) => (
              <Row
                key={point.id}
                point={point}
                sex={post.sex}
                now={now}
                last={index === trail.length - 1}
                isNew={point.kind === 'pista' && fresh.includes(point.sighting.id)}
                selected={point.id === selectedId}
                onPress={() => setSelectedId(point.id === selectedId ? null : point.id)}
              />
            ))}
          </View>
        </ScrollView>
      </View>
      <IconButton
        icon="volver"
        label="Volver"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={[styles.back, { top: insets.top + spacing.sm }]}
      />
    </View>
  );
}

type RowProps = {
  point: TrailPoint;
  sex: Post['sex'];
  now: Date;
  /** El punto donde se perdió, que cierra la línea. */
  last: boolean;
  isNew: boolean;
  selected: boolean;
  onPress: () => void;
};

function Row({ point, sex, now, last, isNew, selected, onPress }: RowProps) {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [confirming, setConfirming] = useState(false);
  const place = point.place || 'Punto marcado en el mapa';
  const when = describeWhen(point.date, now);
  const note =
    point.kind === 'pista' ? point.sighting.note : point.kind === 'aviso' ? point.notice.note : '';

  return (
    <View style={styles.row}>
      <View style={styles.line}>
        <TrailDot kind={point.kind} />
        {last ? null : <View style={styles.stem} />}
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Press
            accessibilityRole="button"
            accessibilityLabel={`${place}, ${when}${isNew ? '. Nueva' : ''}`}
            accessibilityState={{ selected, expanded: selected }}
            onPress={onPress}
            style={[styles.rowText, selected && styles.rowSelected]}>
            <View style={styles.rowHeading}>
              <Text style={styles.place}>
                {place}, {when}
              </Text>
              {isNew ? <Text style={styles.new}>Nueva</Text> : null}
            </View>
            <Text style={styles.detail}>{describePoint(point, sex)}</Text>
            {note ? <Text style={styles.detail}>“{note}”</Text> : null}
          </Press>
          {point.kind === 'pista' && point.sighting.photoPath ? (
            <PhotoGallery
              paths={[point.sighting.photoPath]}
              label="Foto de la pista"
              style={styles.photo}
            />
          ) : null}
        </View>
        {selected && point.kind === 'aviso' ? (
          <Button
            label="Ver el aviso"
            variant="suave"
            onPress={() =>
              router.push({
                pathname: '/publicacion/[id]/avisos',
                params: { id: point.notice.postId },
              })
            }
          />
        ) : null}
        {selected && point.kind === 'pista' ? (
          confirming ? (
            <ConfirmDelete
              question="¿Quitar esta pista del recorrido? No se puede deshacer."
              onKeep={() => setConfirming(false)}
              onDelete={() => run(() => deleteSighting(point.sighting))}
              deleting={busy}
            />
          ) : (
            <>
              <Button
                label="Quitar esta pista"
                variant="peligro"
                onPress={() => setConfirming(true)}
              />
              <ReportButton
                target={{
                  kind: 'pista',
                  id: point.sighting.id,
                  personId: point.sighting.spotterId,
                }}
                name={`Quien envió una pista de ${point.sighting.petName || 'tu mascota'}`}
                label="Reportar esta pista"
              />
            </>
          )
        ) : null}
        {error ? <FieldError>{error}</FieldError> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.hueso },
  map: { flex: 4 },
  back: { position: 'absolute', left: spacing.md },
  sheet: {
    flex: 5,
    marginTop: -OVERLAP,
    overflow: 'hidden',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: colors.hueso,
  },
  content: { paddingTop: spacing.lg, paddingHorizontal: 20, gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 27, lineHeight: 31, color: colors.tinta },
  list: { marginTop: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.xs },
  line: { paddingTop: 10, alignItems: 'center' },
  stem: { flex: 1, width: 2, marginBottom: -10, backgroundColor: colors.tintaSuave },
  rowBody: { flex: 1, paddingBottom: spacing.xs, gap: spacing.xs },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  photo: { width: 72, height: 72, borderRadius: 18 },
  rowText: { flex: 1, minHeight: 48, padding: 8, gap: 2, borderRadius: 16 },
  rowSelected: { backgroundColor: colors.blanco },
  rowHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  place: {
    flex: 1,
    fontFamily: fonts.textoSemi,
    fontSize: 17,
    lineHeight: 23,
    color: colors.tinta,
  },
  new: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.amarillo,
    fontFamily: fonts.textoFuerte,
    fontSize: 13,
    color: colors.tinta,
  },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
});
