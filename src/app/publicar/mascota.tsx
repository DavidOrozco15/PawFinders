import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Icon, type IconName } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { Photo } from '@/components/photo';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getLostLabel, getPhotoLabel } from '@/lib/pet-text';
import { usePendingPosts } from '@/lib/outbox';
import { usePets, type Pet } from '@/lib/pets';
import { getNextStep, hasPhoto, startDraft, usePostDraft, type PostDraft } from '@/lib/post-draft';
import { findLostPost, useMyPosts } from '@/lib/posts';
import { useSession } from '@/lib/session';

/** Un borrador recién abierto, sin nada escrito, no vale la pena retomarlo. */
const isStarted = (draft: PostDraft) =>
  hasPhoto(draft) || Boolean(draft.species ?? draft.location) || draft.name !== '';

/** PUB-04: con ficha, el reporte empieza en el paso 2. */
export default function ElegirMascotaScreen() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const { data: pets, failed } = usePets();
  const { data: posts } = useMyPosts();
  const { loaded: pendingLoaded, pending } = usePendingPosts();
  const { loaded: draftLoaded, draft: saved } = usePostDraft();
  const loaded = pendingLoaded && draftLoaded;
  const draft = saved && isStarted(saved) ? saved : null;

  // Sin fichas ni borrador no hay nada que elegir.
  const nothingToChoose = loaded && !draft && pets?.length === 0;
  useFocusEffect(
    useCallback(() => {
      if (!nothingToChoose) return;
      startDraft(uid);
      router.replace('/publicar/datos');
    }, [nothingToChoose, router, uid]),
  );

  const findPending = (pet: Pet) => pending.find((item) => item.draft.petId === pet.id);

  const choose = (pet: Pet) => {
    const post = findLostPost(posts, pet.id);
    if (post) {
      router.push({ pathname: '/publicacion/[id]', params: { id: post.id } });
      return;
    }
    const unsent = findPending(pet);
    if (unsent) {
      router.push({ pathname: '/publicar/pendiente', params: { id: unsent.draft.id } });
      return;
    }
    router.push(getNextStep(draft?.petId === pet.id ? draft : startDraft(uid, pet)));
  };

  return (
    <AccountScreen
      title="¿A quién perdiste?"
      back={{
        cerrar: true,
        onPress: () => (router.canGoBack() ? router.back() : router.replace('/')),
      }}>
      {(!pets && !failed) || !loaded || nothingToChoose ? (
        <LoadState failed={false} />
      ) : (
        <View style={styles.list}>
          {draft ? (
            <Row
              icon="editar"
              color={colors.turquesa}
              label={
                draft.name ? `Seguir con el reporte de ${draft.name}` : 'Seguir con tu reporte'
              }
              onPress={() => router.push(getNextStep(draft))}
            />
          ) : null}
          {pets ? (
            <View style={styles.grid}>
              {pets.map((pet) => {
                const lost = findLostPost(posts, pet.id);
                const status = lost
                  ? getLostLabel(pet.sex)
                  : findPending(pet)
                    ? 'Por enviar'
                    : null;
                return (
                  <Pressable
                    key={pet.id}
                    accessibilityRole="button"
                    accessibilityLabel={status ? `${pet.name}. Ver su reporte` : pet.name}
                    onPress={() => choose(pet)}
                    style={styles.pet}>
                    <Photo
                      path={pet.photoPath}
                      label={getPhotoLabel(pet)}
                      icon="huella"
                      iconSize={64}
                      style={StyleSheet.absoluteFill}
                    />
                    <Text style={styles.name}>{pet.name}</Text>
                    {status ? <Text style={styles.lost}>{status}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <LoadState failed />
          )}
          <Row
            icon="mas"
            color={colors.amarillo}
            label="Es otra mascota"
            onPress={() => {
              startDraft(uid);
              router.push('/publicar/datos');
            }}
          />
          <Text style={styles.hint}>
            Las mascotas que ya registraste solo necesitan el lugar y una nota. Así publicas más
            rápido.
          </Text>
        </View>
      )}
    </AccountScreen>
  );
}

type RowProps = { icon: IconName; color: string; label: string; onPress: () => void };

function Row({ icon, color, label, onPress }: RowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.row, { backgroundColor: color }]}>
      <View style={styles.rowIcon}>
        <Icon name={icon} />
      </View>
      <Text style={styles.rowText}>{label}</Text>
      <Icon name="flecha" size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pet: {
    flexGrow: 1,
    flexBasis: '45%',
    height: 208,
    padding: spacing.sm,
    borderRadius: radius.bloque,
    overflow: 'hidden',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
  },
  name: {
    maxWidth: '100%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.blanco,
    fontFamily: fonts.titulo,
    fontSize: 18,
    color: colors.tinta,
  },
  lost: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: colors.amarillo,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    color: colors.tinta,
  },
  row: {
    padding: spacing.md,
    gap: 14,
    borderRadius: radius.bloque,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, fontFamily: fonts.titulo, fontSize: 20, color: colors.tinta },
  hint: {
    paddingHorizontal: 4,
    fontFamily: fonts.texto,
    fontSize: 15,
    lineHeight: 21,
    color: colors.tintaSuave,
  },
});
