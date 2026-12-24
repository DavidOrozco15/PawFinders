import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';

import { db } from './firebase';
import { deletePhoto, storePhoto, type PhotoDraft } from './photos';
import { withDeadline } from './saving';
import { useWatched, type Watched } from './use-watched';

export type Species = 'perro' | 'gato' | 'otra';
export type Sex = 'macho' | 'hembra';

/** PER-02. Los textos vacíos y los `null` son datos que la persona no ha registrado. */
export type PetData = {
  name: string;
  species: Species;
  /** Raza, o qué animal es si la especie es "otra". */
  breed: string;
  color: string;
  sex: Sex | null;
  /** Se guarda el año y no la edad para que la ficha no envejezca. */
  birthYear: number | null;
  marks: string;
  microchip: string;
  neutered: boolean | null;
  allergies: string;
  /** Solo la ve su dueño. Nunca se copia a una publicación. */
  secretSign: string;
};

export type Pet = PetData & { id: string; photoPath: string | null };

const getPetsRef = (uid: string) => collection(db, 'users', uid, 'pets');

export const createPetId = (uid: string) => doc(getPetsRef(uid)).id;

export function watchPets(uid: string, onChange: (state: Watched<Pet[]>) => void) {
  return onSnapshot(
    getPetsRef(uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya mascotas.
      if (snapshot.empty && snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
        onChange({ failed: true });
        return;
      }
      const pets = snapshot.docs.map((item) => ({
        ...(item.data() as Omit<Pet, 'id'>),
        id: item.id,
      }));
      pets.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      onChange({ data: pets, failed: false });
    },
    () => onChange({ failed: true }),
  );
}

export const usePets = () => useWatched(watchPets);

export async function savePet(
  uid: string,
  id: string,
  data: PetData,
  photo: PhotoDraft,
  previousPhoto: string | null,
) {
  const photoPath = await storePhoto(`users/${uid}/pets/${id}`, photo);
  await withDeadline(
    setDoc(doc(getPetsRef(uid), id), { ...data, photoPath, updatedAt: serverTimestamp() }),
  );
  if (previousPhoto !== photoPath) deletePhoto(previousPhoto);
}

export async function deletePet(uid: string, pet: Pet) {
  await withDeadline(deleteDoc(doc(getPetsRef(uid), pet.id)));
  deletePhoto(pet.photoPath);
}
