import { Link, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LoadState } from '@/components/load-state';
import { PetPhotos } from '@/components/pet-photos';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { Tile } from '@/components/tile';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { usePets } from '@/lib/pets';
import { useProfile, type Profile } from '@/lib/profile';
import { useSession } from '@/lib/session';
import { formatPhone } from '@/lib/validation';

/** PER-01. */
export default function PerfilScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useSession();
  const { data: profile, failed } = useProfile();
  const { data: pets = [] } = usePets();
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          Perfil
        </Text>
        <IconButton icon="ajustes" label="Ajustes" onPress={() => router.push('/ajustes')} />
      </View>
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
    </ScrollView>
  );
}

function ProfileCard({ profile, email }: { profile: Profile; email: string }) {
  return (
    <Link href="/editar-perfil" asChild>
      <Press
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
      </Press>
    </Link>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
});
