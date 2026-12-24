import {
  doc,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';

import { db } from './firebase';
import { deletePhoto, storePhoto, type PhotoDraft } from './photos';
import { withDeadline } from './saving';
import { useWatched, type Watched } from './use-watched';

export type Profile = { name: string; phone: string; photoPath: string | null };

const getProfileRef = (uid: string) => doc(db, 'users', uid);
/** El teléfono va aparte: Firestore entrega un documento completo o nada (PRI-01). */
const getContactRef = (uid: string) => doc(db, 'users', uid, 'private', 'contact');

export function watchProfile(uid: string, onChange: (state: Watched<Profile>) => void) {
  const parts: { profile?: Partial<Profile>; contact?: { phone?: string } } = {};

  const watchPart = (reference: DocumentReference, part: keyof typeof parts) =>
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
        const { profile, contact } = parts;
        if (!profile || !contact) return;
        onChange({
          data: {
            name: profile.name ?? '',
            photoPath: profile.photoPath ?? null,
            phone: contact.phone ?? '',
          },
          failed: false,
        });
      },
      () => onChange({ failed: true }),
    );

  const stops = [
    watchPart(getProfileRef(uid), 'profile'),
    watchPart(getContactRef(uid), 'contact'),
  ];
  return () => stops.forEach((stop) => stop());
}

export const useProfile = () => useWatched(watchProfile);

/** PER-01: guarda el perfil y borra la foto que ya no se usa. */
export async function saveProfile(
  uid: string,
  { name, phone }: Pick<Profile, 'name' | 'phone'>,
  photo: PhotoDraft,
  previousPhoto: string | null,
) {
  const photoPath = await storePhoto(`users/${uid}/profile`, photo);
  const batch = writeBatch(db);
  batch.set(getProfileRef(uid), { name, photoPath, updatedAt: serverTimestamp() });
  if (phone) batch.set(getContactRef(uid), { phone, updatedAt: serverTimestamp() });
  else batch.delete(getContactRef(uid));
  await withDeadline(batch.commit());
  if (previousPhoto !== photoPath) deletePhoto(previousPhoto);
}
