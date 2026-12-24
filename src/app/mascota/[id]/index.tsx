import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { PetMissing } from '@/components/pet-missing';
import { PhotoGallery } from '@/components/photo-gallery';
import { Press } from '@/components/press';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { enterInOrder } from '@/lib/motion';
import { describeAge, describeHealth, describePet, getPhotoLabel } from '@/lib/pet-text';
import { getPhotoPaths } from '@/lib/photo-list';
import { usePendingPosts } from '@/lib/outbox';
import { usePets } from '@/lib/pets';
import { getNextStep, startDraft, usePostDraft } from '@/lib/post-draft';
import { findLostPost, useMyPosts } from '@/lib/posts';
import { useSession } from '@/lib/session';

/** PER-02: ficha de una mascota. */
export default function FichaScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid ?? '';
  const { data: pets, failed } = usePets();
  const { data: posts } = useMyPosts();
  const { pending } = usePendingPosts();
  const { draft } = usePostDraft();
  const [secretVisible, setSecretVisible] = useState(false);
  const pet = pets?.find((item) => item.id === id);
  if (!pet) return <PetMissing loaded={Boolean(pets)} failed={failed} />;

  const post = findLostPost(posts, pet.id);
  const unsent = pending.find((item) => item.draft.petId === pet.id);
  const age = describeAge(pet);
  return (
    <AccountScreen
      title={`Ficha de ${pet.name}`}
      back={{ onPress: () => router.back() }}
      action={{
        icon: 'editar',
        label: 'Editar ficha',
        onPress: () => router.push({ pathname: '/mascota/[id]/editar', params: { id } }),
      }}
      footer={
        post ? (
          <Button
            label="Ver su reporte"
            onPress={() => router.push({ pathname: '/publicacion/[id]', params: { id: post.id } })}
          />
        ) : unsent ? (
          <Button
            label="Ver su reporte por enviar"
            onPress={() =>
              router.push({ pathname: '/publicar/pendiente', params: { id: unsent.draft.id } })
            }
          />
        ) : (
          <Button
            label="Se perdió, publicarlo ya"
            variant="urgente"
            icon={<Icon name="alerta" />}
            onPress={() =>
              router.push(getNextStep(draft?.petId === pet.id ? draft : startDraft(uid, pet)))
            }
          />
        )
      }>
      <View style={styles.grid}>
        <View style={styles.row}>
          <Block order={0} style={styles.photoBlock}>
            <PhotoGallery
              paths={getPhotoPaths(pet)}
              label={getPhotoLabel(pet)}
              iconSize={64}
              style={styles.photo}
            />
          </Block>
          <Block order={1}>
            <Text style={styles.main}>{describePet(pet)}</Text>
            {age ? <Text style={styles.detail}>{age}</Text> : null}
            <Text style={[styles.title, styles.bottom]}>Señas</Text>
            <Text style={styles.detail}>{pet.marks || 'Sin registrar'}</Text>
          </Block>
        </View>
        <View style={styles.row}>
          <Block order={2}>
            <BlockIcon name="escudo" />
            <Text style={[styles.title, styles.bottom]}>Microchip</Text>
            <Text style={styles.detail}>{pet.microchip || 'Sin registrar'}</Text>
          </Block>
          <Block order={3}>
            <BlockIcon name="ayuda" />
            <Text style={[styles.title, styles.bottom]}>Salud</Text>
            <Text style={styles.detail}>{describeHealth(pet) || 'Sin registrar'}</Text>
          </Block>
        </View>
        <Press
          accessibilityRole="button"
          accessibilityLabel={secretVisible ? 'Ocultar seña secreta' : 'Ver seña secreta'}
          disabled={!pet.secretSign}
          onPress={() => setSecretVisible(!secretVisible)}
          style={styles.secret}>
          <BlockIcon name="ojo" color={colors.amarilloClaro} />
          <View style={styles.secretText}>
            <Text style={styles.main}>Seña secreta</Text>
            <Text style={styles.detail}>
              {!pet.secretSign
                ? 'Sin registrar. Sirve para probar que es tu mascota.'
                : secretVisible
                  ? pet.secretSign
                  : 'Solo tú la ves. Toca para mostrarla.'}
            </Text>
          </View>
        </Press>
      </View>
    </AccountScreen>
  );
}

type BlockProps = { order: number; style?: ViewStyle; children: ReactNode };

function Block({ order, style, children }: BlockProps) {
  return (
    <Animated.View entering={enterInOrder(order)} style={[styles.block, style]}>
      {children}
    </Animated.View>
  );
}

function BlockIcon({ name, color = colors.turquesaClaro }: { name: IconName; color?: string }) {
  return (
    <View style={[styles.icon, { backgroundColor: color }]}>
      <Icon name={name} />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  block: {
    flex: 1,
    minHeight: 136,
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    overflow: 'hidden',
  },
  photoBlock: { minHeight: 200, padding: 0 },
  photo: { flex: 1 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 22, color: colors.tinta },
  title: { fontFamily: fonts.titulo, fontSize: 19, color: colors.tinta },
  bottom: { marginTop: 'auto' },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
  secret: {
    padding: spacing.md,
    gap: 14,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  secretText: { flex: 1 },
});
