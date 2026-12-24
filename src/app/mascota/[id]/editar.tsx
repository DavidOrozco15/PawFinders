import { useLocalSearchParams } from 'expo-router';

import { PetForm } from '@/components/pet-form';
import { PetMissing } from '@/components/pet-missing';
import { usePets } from '@/lib/pets';

export default function EditarMascotaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: pets, failed } = usePets();
  const pet = pets?.find((item) => item.id === id);
  return pet ? <PetForm pet={pet} /> : <PetMissing loaded={Boolean(pets)} failed={failed} />;
}
