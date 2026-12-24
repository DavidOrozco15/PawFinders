import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { Photo } from '@/components/photo';
import { Tile } from '@/components/tile';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getPhotoLabel } from '@/lib/pet-text';
import { usePets, type Pet } from '@/lib/pets';
import { useProfile, type Profile } from '@/lib/profile';
import { useSession } from '@/lib/session';
import { formatPhone } from '@/lib/validation';

/** PER-01. "Cerrar sesión" (CTA-07) vive aquí hasta que el módulo 10 programe "Ajustes". */
export default function PerfilScreen() {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useSession();
  const { data: profile, failed } = useProfile();
  const { data: pets = [] } = usePets();
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}>
      <Text accessibilityRole="header" style={styles.title}>
        Perfil
      </Text>
      {profile ? (
        <ProfileCard profile={profile} email={user?.email ?? ''} />
      ) : (
        <LoadState failed={failed} />
      )}
      <View style={styles.row}>
        <Tile
          href="/mis-mascotas"
          icon="huella"
          label="Mis mascotas"
          color={colors.turquesa}
          media={pets.length > 0 ? <PetPhotos pets={pets} /> : undefined}
        />
        <Tile
          href="/mis-publicaciones"
          icon="marcador"
          label="Mis publicaciones"
          color={colors.amarillo}
        />
      </View>
      <View style={styles.row}>
        <Tile
          href="/mis-datos"
          icon="escudo"
          label="Mis datos"
          detail="Ver o borrar"
          color={colors.blanco}
          iconBackground={colors.turquesaClaro}
        />
        <Tile
          href="/ayuda"
          icon="ayuda"
          label="Ayuda y emergencias"
          color={colors.blanco}
          iconBackground={colors.turquesaClaro}
        />
      </View>
      <Button
        label="Cerrar sesión"
        variant="suave"
        icon={<Icon name="salir" />}
        onPress={signOut}
      />
    </ScrollView>
  );
}

function ProfileCard({ profile, email }: { profile: Profile; email: string }) {
  return (
    <Link href="/editar-perfil" asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Editar perfil. ${profile.name || 'Sin nombre'}`}
        style={styles.card}>
        <Photo
          path={profile.photoPath}
          label="Tu foto"
          icon="perfil"
          initial={profile.name.charAt(0).toUpperCase()}
          iconSize={36}
          style={styles.photo}
        />
        <View style={styles.cardText}>
          <Text style={styles.name}>{profile.name || 'Agrega tu nombre'}</Text>
          <Text style={styles.detail}>
            {profile.phone ? `${formatPhone(profile.phone)}, solo tú lo ves` : email}
          </Text>
        </View>
        <Icon name="editar" size={22} color={colors.blanco} />
      </Pressable>
    </Link>
  );
}

function PetPhotos({ pets }: { pets: Pet[] }) {
  return (
    <View style={styles.pets}>
      {pets.slice(0, 2).map((pet, index) => (
        <Photo
          key={pet.id}
          path={pet.photoPath}
          label={getPhotoLabel(pet)}
          icon="huella"
          iconSize={30}
          style={[styles.pet, index > 0 && styles.petOverlap]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 34, color: colors.tinta },
  row: { flexDirection: 'row', gap: spacing.sm },
  card: {
    padding: spacing.md,
    gap: 14,
    borderRadius: radius.bloque,
    backgroundColor: colors.verdeProfundo,
    flexDirection: 'row',
    alignItems: 'center',
  },
  photo: { width: 76, height: 76, borderRadius: radius.bloque, backgroundColor: colors.amarillo },
  cardText: { flex: 1, gap: 3 },
  name: { fontFamily: fonts.titulo, fontSize: 25, lineHeight: 29, color: colors.blanco },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.blanco },
  pets: { flexDirection: 'row' },
  pet: { width: 68, height: 68, borderRadius: 22, borderWidth: 3, borderColor: colors.blanco },
  petOverlap: { marginLeft: -18 },
});
