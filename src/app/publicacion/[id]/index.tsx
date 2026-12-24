import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountScreen, Hero, Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { PhotoGallery } from '@/components/photo-gallery';
import { PlaceMap } from '@/components/place-map';
import { PostMissing } from '@/components/post-missing';
import { RemovedPost } from '@/components/removed-post';
import { useReport } from '@/components/report-button';
import { ClosedPost } from '@/components/closed-post';
import { Note } from '@/components/note';
import { ShareSheet } from '@/components/share-sheet';
import { StatusBadge } from '@/components/status-badge';
import { StillSearching } from '@/components/still-searching';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useBlocks } from '@/lib/blocks';
import { useMyClaim, usePostClaims } from '@/lib/claim-list';
import { describeClaims } from '@/lib/claim-text';
import { usePostMatches } from '@/lib/match-list';
import { isOffMap } from '@/lib/freshness';
import { useOpenNearAlert } from '@/lib/near-alert-list';
import { useMyNotice, usePostNotices } from '@/lib/notice-list';
import {
  describeBehavior,
  getPostTitle,
  getSpeciesName,
  getStatusLabel,
  matchSex,
} from '@/lib/pet-text';
import { getPhotoPaths } from '@/lib/photo-list';
import { usePost, useSecretSign, type Post } from '@/lib/posts';
import { useSession } from '@/lib/session';
import { usePostSightings } from '@/lib/sighting-list';
import { describeDay, describeElapsed, describeHour } from '@/lib/time-text';
import { describeActivity } from '@/lib/trail';

/** CON-01 y PRI-01: detalle de un reporte, sin teléfonos. */
export default function PublicacionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post, failed } = usePost(id);
  useOpenNearAlert(id);
  const { isBlocked } = useBlocks();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (post && isBlocked(post.ownerId)) return <BlockedPost onBack={goBack} />;
  if (post?.status === 'en-casa') return <ClosedPost post={post} onBack={goBack} />;
  if (post?.status === 'retirada') return <RemovedPost post={post} onBack={goBack} />;
  if (post) return <PostDetail post={post} onBack={goBack} />;
  return <PostMissing loaded={post === null} failed={failed} />;
}

/** CON-08: se llega aquí por un enlace o por un aviso viejo. */
function BlockedPost({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  return (
    <AccountScreen
      back={{ onPress: onBack }}
      footer={
        <Button
          label="Ver personas bloqueadas"
          variant="suave"
          onPress={() => router.push('/bloqueadas')}
        />
      }>
      <Hero icon="prohibido" title="Bloqueaste a esta persona" color={colors.turquesaClaro}>
        Por eso no ves esta publicación.
      </Hero>
    </AccountScreen>
  );
}

function PostDetail({ post, onBack }: { post: Post; onBack: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const own = useSession().user?.uid === post.ownerId;
  const { data: notices = [] } = usePostNotices(post.id);
  const { data: sightings = [] } = usePostSightings(post.id);
  const { data: matches } = usePostMatches(post.id);
  const activity = describeActivity(notices, sightings, matches);
  const { data: myNotice } = useMyNotice(post.id);
  const { data: myClaim } = useMyClaim(post.id);
  const [sharing, setSharing] = useState(false);
  const report = useReport(
    { kind: 'publicacion', id: post.id, personId: post.ownerId },
    `Quien publicó a ${post.name || 'una mascota'}`,
  );
  const params = { id: post.id };
  const found = post.status === 'encontrada';
  const offMap = isOffMap(post);
  const facts = [
    { label: 'Especie', value: getSpeciesName(post) },
    { label: post.species === 'otra' ? 'Animal' : 'Raza', value: post.breed },
    { label: 'Color', value: post.color },
  ].filter(({ value }) => value);
  const behavior = describeBehavior(post.behavior, post.sex);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.md }]}>
      <View>
        <PhotoGallery
          paths={getPhotoPaths(post)}
          label={post.name ? `Foto de ${post.name}` : 'Foto de la mascota'}
          iconSize={96}
          style={styles.photo}
        />
        <View style={[styles.photoButtons, { top: insets.top + spacing.sm }]}>
          <IconButton icon="volver" label="Volver" onPress={onBack} />
          <View style={styles.photoActions}>
            {own ? null : (
              <IconButton icon="bandera" label="Reportar publicación" onPress={report} />
            )}
            <IconButton icon="compartir" label="Compartir" onPress={() => setSharing(true)} />
          </View>
        </View>
      </View>
      <ShareSheet post={post} visible={sharing} onClose={() => setSharing(false)} />

      <View style={styles.body}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.name}>
            {found && own ? 'Mascota encontrada' : getPostTitle(post)}
          </Text>
          <StatusBadge status={post.status}>
            {`${getStatusLabel(post)} ${describeElapsed(post.lostAt)}`}
          </StatusBadge>
        </View>

        {own ? <StillSearching post={post} /> : null}
        {offMap && !own ? (
          <Tip icon="mapa">
            Hace más de 30 días que no confirman esta publicación, así que ya no está en el mapa.{' '}
            {found
              ? `Si es tuya, ${matchSex(post.sex, 'reclámala')} igual.`
              : `Si ${matchSex(post.sex, 'la')} viste, avísale igual a su familia.`}
          </Tip>
        ) : null}

        <View style={styles.row}>
          {facts.map(({ label, value }) => (
            <View key={label} style={styles.fact}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver en el mapa"
            disabled={offMap}
            onPress={() =>
              router.dismissTo({
                pathname: '/mapa',
                params: { id: post.id, vez: String(Date.now()) },
              })
            }
            style={styles.map}>
            {/* El mapa se quedaría con el toque. */}
            <View pointerEvents="none" style={styles.fill}>
              <PlaceMap
                initial={post.location}
                found={found}
                close
                label={
                  found
                    ? 'Mapa con el lugar donde apareció'
                    : 'Mapa con el último lugar donde la vieron'
                }
                style={styles.fill}
              />
            </View>
          </Pressable>
          <View style={styles.place}>
            <Text style={styles.label}>{found ? 'Dónde apareció' : 'Última vez'}</Text>
            <Text style={styles.placeName}>{post.place || 'Punto marcado en el mapa'}</Text>
            <Text style={styles.label}>
              {describeDay(post.lostAt)}, {describeHour(post.lostAt)}
            </Text>
            {behavior ? <Text style={styles.behavior}>{behavior}</Text> : null}
          </View>
        </View>

        {post.description ? <Text style={styles.description}>{post.description}</Text> : null}
        {found && !own ? (
          <Tip icon="escudo" color={colors.turquesaClaro}>
            La persona que {matchSex(post.sex, 'la')} cuida pide una seña para{' '}
            {matchSex(post.sex, 'entregarla')}.
          </Tip>
        ) : null}
        {found && own ? <SecretSign id={post.id} /> : null}
        {own ? (
          <Tip icon="ojo" color={colors.blanco}>
            {found
              ? 'Es tu publicación. Así la ven los demás, sin tu teléfono ni la seña secreta.'
              : 'Es tu reporte. Así lo ven los demás: tu teléfono no se muestra.'}
          </Tip>
        ) : null}
      </View>

      <View style={styles.footer}>
        {own && found ? (
          <FoundOwnerButtons post={post} />
        ) : own ? (
          <>
            {activity ? <Note icon="avisos">Tienes {activity}.</Note> : null}
            <Button
              label="Abrir panel de búsqueda"
              variant={activity ? 'urgente' : 'suave'}
              icon={<Icon name="buscar" />}
              onPress={() => router.push({ pathname: '/publicacion/[id]/busqueda', params })}
            />
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button
                  label="Editar"
                  variant="suave"
                  onPress={() => router.push({ pathname: '/publicacion/[id]/editar', params })}
                />
              </View>
              <View style={styles.action}>
                <Button
                  label={`Ya ${matchSex(post.sex, 'la')} encontré`}
                  onPress={() => router.push({ pathname: '/publicacion/[id]/cerrar', params })}
                />
              </View>
            </View>
          </>
        ) : found ? (
          <>
            <Note icon="candado">
              Quien {matchSex(post.sex, 'la')} cuida no muestra su teléfono. Le avisamos por ti.
            </Note>
            {myClaim ? (
              <Button
                label="Ver mi reclamo"
                onPress={() =>
                  router.push({ pathname: '/reclamo/[id]', params: { id: myClaim.id } })
                }
              />
            ) : (
              <Button
                label="Es mi mascota"
                onPress={() => router.push({ pathname: '/publicacion/[id]/reclamar', params })}
              />
            )}
          </>
        ) : (
          <>
            <Note icon="candado">El teléfono del dueño no se muestra. Le avisamos por ti.</Note>
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button
                  label={`${matchSex(post.sex, 'La')} vi`}
                  variant="suave"
                  onPress={() => router.push({ pathname: '/publicacion/[id]/vi', params })}
                />
              </View>
              <View style={styles.action}>
                {myNotice ? (
                  <Button
                    label="Ver mi aviso"
                    onPress={() =>
                      router.push({ pathname: '/aviso/[id]', params: { id: myNotice.id } })
                    }
                  />
                ) : (
                  <Button
                    label="Está conmigo"
                    onPress={() => router.push({ pathname: '/publicacion/[id]/encontre', params })}
                  />
                )}
              </View>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

/** PUB-08: solo la persona que la guardó llega aquí, y las reglas no se la dan a nadie más. */
function SecretSign({ id }: { id: string }) {
  const { data: sign } = useSecretSign(id);
  if (!sign) return null;
  return (
    <Tip icon="candado">
      <Strong>Tu seña secreta: </Strong>
      {sign}
      {'\n'}Solo la ves tú.
    </Tip>
  );
}

function FoundOwnerButtons({ post }: { post: Post }) {
  const router = useRouter();
  const { data: claims = [] } = usePostClaims(post.id);
  const params = { id: post.id };
  return (
    <>
      {claims.length > 0 ? (
        <Button
          label={`Ver ${describeClaims(claims)}`}
          variant={claims.some(({ openedAt }) => !openedAt) ? 'urgente' : 'suave'}
          icon={<Icon name="escudo" />}
          onPress={() => router.push({ pathname: '/publicacion/[id]/reclamos', params })}
        />
      ) : null}
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button
            label="Editar"
            variant="suave"
            onPress={() => router.push({ pathname: '/publicacion/[id]/editar', params })}
          />
        </View>
        <View style={styles.action}>
          <Button
            label={`Ya ${matchSex(post.sex, 'la')} entregué`}
            onPress={() => router.push({ pathname: '/publicacion/[id]/cerrar', params })}
          />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.hueso },
  content: { flexGrow: 1 },
  photo: { height: 320, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  photoButtons: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  photoActions: { flexDirection: 'row', gap: 10 },
  body: { padding: spacing.md, gap: spacing.sm },
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: { flexShrink: 1, fontFamily: fonts.titulo, fontSize: 34, color: colors.tinta },
  row: { flexDirection: 'row', gap: spacing.sm },
  fact: { flex: 1, padding: 14, gap: 2, borderRadius: 22, backgroundColor: colors.blanco },
  label: { fontFamily: fonts.textoSemi, fontSize: 14, color: colors.tintaSuave },
  value: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  map: { flex: 1, minHeight: 160, borderRadius: radius.bloque, overflow: 'hidden' },
  fill: { flex: 1 },
  place: {
    flex: 1,
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
  placeName: { fontFamily: fonts.titulo, fontSize: 18, lineHeight: 22, color: colors.tinta },
  behavior: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.amarilloClaro,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    color: colors.tinta,
  },
  description: {
    padding: spacing.md,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colors.blanco,
    fontFamily: fonts.textoSemi,
    fontSize: 16,
    lineHeight: 23,
    color: colors.tinta,
  },
  footer: { marginTop: 'auto', paddingTop: 8, paddingHorizontal: spacing.md, gap: 10 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
