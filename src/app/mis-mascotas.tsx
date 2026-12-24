import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Icon } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { enterInOrder } from '@/lib/motion';
import { getLostLabel, getPhotoLabel } from '@/lib/pet-text';
import { usePets, type Pet } from '@/lib/pets';
import { findLostPost, useMyPosts } from '@/lib/posts';

/** PER-02: mascotas registradas. */
export default function MisMascotasScreen() {
  const router = useRouter();
  const { data: pets, failed } = usePets();
  const { data: posts } = useMyPosts();
  return (
    <AccountScreen
      title="Mis mascotas"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/perfil')) }}>
      {pets ? (
        <View style={styles.list}>
          {pets.length === 0 ? (
            <View style={styles.empty}>
              <Hero icon="huella" title="Registra a tu mascota">
                Con la ficha lista, si se pierde la publicas en menos pasos.
              </Hero>
            </View>
          ) : null}
          {pets.map((pet, index) => (
            <PetCard
              key={pet.id}
              pet={pet}
              // Sin conexión no se sabe si hay un reporte, así que no se dice nada.
              lost={posts && Boolean(findLostPost(posts, pet.id))}
              order={index}
              onPress={() => router.push({ pathname: '/mascota/[id]', params: { id: pet.id } })}
            />
          ))}
          <Press
            accessibilityRole="button"
            onPress={() => router.push('/mascota/nueva')}
            style={styles.add}>
            <View style={styles.addIcon}>
              <Icon name="mas" />
            </View>
            <Text style={styles.addText}>
              {pets.length === 0 ? 'Registrar mascota' : 'Registrar otra mascota'}
            </Text>
          </Press>
        </View>
      ) : (
        <LoadState failed={failed} />
      )}
    </AccountScreen>
  );
}

type PetCardProps = { pet: Pet; lost?: boolean; order: number; onPress: () => void };

function PetCard({ pet, lost, order, onPress }: PetCardProps) {
  return (
    <Animated.View entering={enterInOrder(order)}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={`Ver la ficha de ${pet.name}`}
        onPress={onPress}
        style={styles.card}>
        <Photo
          path={pet.photoPath}
          label={getPhotoLabel(pet)}
          icon="huella"
          iconSize={72}
          style={styles.photo}
        />
        <View style={styles.cardFooter}>
          <Text style={styles.name}>{pet.name}</Text>
          {lost === undefined ? null : (
            <Text style={[styles.status, lost && styles.statusLost]}>
              {lost ? getLostLabel(pet.sex) : 'En casa'}
            </Text>
          )}
        </View>
      </Press>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  empty: { gap: 18, marginBottom: spacing.sm },
  card: { padding: 8, gap: 6, borderRadius: radius.bloque, backgroundColor: colors.blanco },
  photo: { height: 210, borderRadius: 22 },
  cardFooter: {
    paddingHorizontal: 6,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: { flex: 1, fontFamily: fonts.titulo, fontSize: 23, color: colors.tinta },
  status: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: colors.turquesaClaro,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    color: colors.tinta,
  },
  statusLost: { backgroundColor: colors.amarillo },
  add: {
    padding: spacing.md,
    gap: 14,
    borderRadius: radius.bloque,
    backgroundColor: colors.turquesa,
    flexDirection: 'row',
    alignItems: 'center',
  },
  addIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { flex: 1, fontFamily: fonts.titulo, fontSize: 20, color: colors.tinta },
});
