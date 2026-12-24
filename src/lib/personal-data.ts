import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';

import { db } from './firebase';
import { deletePhoto, storePhoto, type PhotoDraft } from './photos';
import { withDeadline } from './saving';

/** Lo que toda cuenta tiene que dar. `birthDate` va como `AAAA-MM-DD`. */
export type PersonalData = { name: string; birthDate: string; phone: string };

export const getProfileRef = (uid: string) => doc(db, 'users', uid);
/** El teléfono y la fecha van aparte: Firestore entrega un documento completo o nada (PRI-01). */
export const getContactRef = (uid: string) => doc(db, 'users', uid, 'private', 'contact');
export const getBirthRef = (uid: string) => doc(db, 'users', uid, 'private', 'birth');

/** PER-01: guarda el perfil y borra la foto que ya no se usa. */
export async function saveProfile(
  uid: string,
  { name, birthDate, phone }: PersonalData,
  photo: PhotoDraft = { path: null, uri: null },
  previousPhoto: string | null = null,
) {
  const photoPath = await storePhoto(`users/${uid}/profile`, photo);
  const updatedAt = serverTimestamp();
  const batch = writeBatch(db);
  batch.set(getProfileRef(uid), { name, photoPath, updatedAt });
  batch.set(getContactRef(uid), { phone, updatedAt });
  batch.set(getBirthRef(uid), { date: birthDate, updatedAt });
  await withDeadline(batch.commit());
  if (previousPhoto !== photoPath) deletePhoto(previousPhoto);
}

export type PersonalDataState = {
  complete: boolean;
  /** `false` mientras no se sepa si faltan datos o solo falta conexión. */
  confirmed: boolean;
  unreachable: boolean;
};

const getStorageKey = (uid: string) => `datos-completos:${uid}`;

/**
 * CTA-02: sigue si la cuenta ya dio sus datos. Basta con mirar la fecha de nacimiento, porque las
 * reglas solo la aceptan junto con el nombre y el teléfono. Guarda una copia en el teléfono para que
 * la app abra sin internet.
 */
export function watchPersonalData(uid: string, onChange: (state: PersonalDataState) => void) {
  let state: PersonalDataState = { complete: false, confirmed: false, unreachable: false };
  let active = true;
  const update = (next: PersonalDataState) => {
    if (!active) return;
    state = next;
    onChange(next);
  };

  AsyncStorage.getItem(getStorageKey(uid))
    .then((saved) => {
      if (saved && !state.confirmed) update({ ...state, complete: true });
    })
    .catch(() => {
      // Sin la copia local, la respuesta llega de Firestore.
    });

  const unsubscribe = onSnapshot(
    getBirthRef(uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      const exists = snapshot.exists();
      if (snapshot.metadata.fromCache) {
        // Sin respuesta del servidor, que falte aquí no prueba que no se haya guardado.
        update({
          ...state,
          complete: state.complete || exists,
          unreachable: !state.confirmed,
        });
        return;
      }
      update({ complete: exists, confirmed: true, unreachable: false });
      if (exists && !snapshot.metadata.hasPendingWrites) {
        AsyncStorage.setItem(getStorageKey(uid), 'si').catch(() => {
          // Solo se pierde la copia para abrir sin internet.
        });
      }
    },
    () => update({ ...state, unreachable: true }),
  );

  return () => {
    active = false;
    unsubscribe();
  };
}
