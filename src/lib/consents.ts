import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';

import { db } from './firebase';
import { DATA_CONTROLLER } from './help';
import { getPermissionText, type Permission } from './permission';
import type { Watched } from './use-watched';

/** Lo que se explica antes de autorizar el uso de los datos. La política lo cuenta completo. */
export const dataPermission: Permission = {
  label: 'Autorizo a PawFinders a usar mis datos como se explica aquí',
  points: [
    {
      icon: 'perfil',
      title: 'Qué guardamos',
      text: 'Tu nombre, fecha de nacimiento, teléfono y correo, y lo que tú agregues: foto, mascotas y publicaciones.',
    },
    {
      icon: 'huella',
      title: 'Para qué',
      text: 'Para que entres a tu cuenta, para saber que eres mayor de edad, para ayudar a que las mascotas vuelvan a casa y para avisarte.',
    },
    {
      icon: 'ojo',
      title: 'Quién los ve',
      text: 'Lo que publicas lo ven otras personas. Tu teléfono, solo la persona con quien lo compartas. Tu fecha de nacimiento, nadie más.',
    },
    {
      icon: 'escudo',
      title: 'Tú decides',
      text: 'En Perfil, Mis datos, puedes verlos, corregirlos, borrarlos o retirar este permiso.',
    },
    {
      icon: 'candado',
      title: 'Dónde están y quién responde',
      text: `En servidores de Google, que pueden estar fuera de Colombia. Responsable: ${DATA_CONTROLLER ?? 'por definir'}.`,
    },
  ],
};

/**
 * PRI-02: textos que la persona acepta. Cada aceptación guarda el texto exacto como prueba.
 * Si un texto cambia, sube su `version`: la app lo volverá a pedir a todas las cuentas.
 */
export const consents = {
  datos: {
    version: 3,
    label: dataPermission.label,
    text: getPermissionText(dataPermission),
  },
  normas: {
    version: 1,
    label: 'Acepto las normas de la comunidad y los términos de uso',
    text: 'Acepto las normas de la comunidad y los términos de uso',
  },
} as const;

export type ConsentType = keyof typeof consents;

export const getConsentId = (type: ConsentType) => `${type}-v${consents[type].version}`;

/** Permisos vigentes que esta persona todavía no ha dado. */
export function getMissingConsents(accepted: readonly string[]): ConsentType[] {
  return (Object.keys(consents) as ConsentType[]).filter(
    (type) => !accepted.includes(getConsentId(type)),
  );
}

export async function acceptConsents(uid: string, types: ConsentType[]) {
  const batch = writeBatch(db);
  for (const type of types) {
    batch.set(doc(db, 'users', uid, 'consents', getConsentId(type)), {
      type,
      version: consents[type].version,
      text: consents[type].text,
      acceptedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

/** PER-03: cuándo aceptó la persona cada permiso vigente. */
export const watchConsentDates = (
  uid: string,
  onChange: (state: Watched<Partial<Record<ConsentType, Date>>>) => void,
) =>
  onSnapshot(
    collection(db, 'users', uid, 'consents'),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.empty && snapshot.metadata.fromCache) return onChange({ failed: true });
      const dates: Partial<Record<ConsentType, Date>> = {};
      for (const type of Object.keys(consents) as ConsentType[]) {
        const saved = snapshot.docs.find(({ id }) => id === getConsentId(type));
        if (saved) dates[type] = saved.data({ serverTimestamps: 'estimate' }).acceptedAt.toDate();
      }
      onChange({ data: dates, failed: false });
    },
    () => onChange({ failed: true }),
  );

export type ConsentState = {
  accepted: string[];
  /** `false` mientras no se sepa si faltan permisos o solo falta conexión. */
  confirmed: boolean;
  unreachable: boolean;
};

const getStorageKey = (uid: string) => `permisos:${uid}`;

/**
 * Sigue los permisos de una cuenta. Guarda una copia en el teléfono para que la app
 * abra sin internet sin volver a pedirlos.
 */
export function watchConsents(uid: string, onChange: (state: ConsentState) => void) {
  let state: ConsentState = { accepted: [], confirmed: false, unreachable: false };
  let active = true;
  const update = (next: ConsentState) => {
    if (!active) return;
    state = next;
    onChange(next);
  };

  AsyncStorage.getItem(getStorageKey(uid))
    .then((saved) => {
      if (saved && !state.confirmed) {
        update({ ...state, accepted: [...state.accepted, ...(JSON.parse(saved) as string[])] });
      }
    })
    .catch(() => {
      // Sin la copia local, la respuesta llega de Firestore.
    });

  const unsubscribe = onSnapshot(
    collection(db, 'users', uid, 'consents'),
    { includeMetadataChanges: true },
    (snapshot) => {
      const ids = snapshot.docs.map((item) => item.id);
      if (snapshot.metadata.fromCache) {
        // Sin respuesta del servidor, que falte un permiso aquí no prueba que no se haya dado.
        update({ ...state, accepted: [...state.accepted, ...ids], unreachable: !state.confirmed });
        return;
      }
      update({ accepted: ids, confirmed: true, unreachable: false });
      if (!snapshot.metadata.hasPendingWrites) {
        AsyncStorage.setItem(getStorageKey(uid), JSON.stringify(ids)).catch(() => {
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
