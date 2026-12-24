import { StyleSheet, View } from 'react-native';

import { Photo } from '@/components/photo';
import { colors } from '@/constants/theme';
import { getPhotoLabel } from '@/lib/pet-text';
import type { Pet } from '@/lib/pets';

/** Fotos de las dos primeras mascotas, para el bloque "Mis mascotas". */
export function PetPhotos({ pets }: { pets: Pet[] }) {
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
  pets: { flexDirection: 'row' },
  pet: { width: 68, height: 68, borderRadius: 22, borderWidth: 3, borderColor: colors.blanco },
  petOverlap: { marginLeft: -18 },
});
