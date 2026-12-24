import { onSnapshot, type DocumentReference } from 'firebase/firestore';

import { getBirthRef, getContactRef, getProfileRef, type PersonalData } from './personal-data';
import { useWatched, type Watched } from './use-watched';

/** Un dato que la cuenta aún no ha dado llega vacío. */
export type Profile = PersonalData & { photoPath: string | null };

type Parts = {
  profile?: { name?: string; photoPath?: string | null };
  contact?: { phone?: string };
  birth?: { date?: string };
};

export function watchProfile(uid: string, onChange: (state: Watched<Profile>) => void) {
  const parts: Parts = {};

  const watchPart = (reference: DocumentReference, part: keyof Parts) =>
    onSnapshot(
      reference,
      { includeMetadataChanges: true },
      (snapshot) => {
        // Sin respuesta del servidor, que falte aquí no prueba que no exista.
        if (!snapshot.exists() && snapshot.metadata.fromCache) {
          if (!parts[part]) onChange({ failed: true });
          return;
        }
        parts[part] = snapshot.data() ?? {};
        const { profile, contact, birth } = parts;
        if (!profile || !contact || !birth) return;
        onChange({
          data: {
            name: profile.name ?? '',
            photoPath: profile.photoPath ?? null,
            phone: contact.phone ?? '',
            birthDate: birth.date ?? '',
          },
          failed: false,
        });
      },
      () => onChange({ failed: true }),
    );

  const stops = [
    watchPart(getProfileRef(uid), 'profile'),
    watchPart(getContactRef(uid), 'contact'),
    watchPart(getBirthRef(uid), 'birth'),
  ];
  return () => stops.forEach((stop) => stop());
}

export const useProfile = () => useWatched(watchProfile);
