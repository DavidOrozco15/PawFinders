import { doc, onSnapshot, type DocumentData } from 'firebase/firestore';

import { db } from './firebase';

/** SEG-09: por qué se retiró una publicación desde el panel del dueño de la app. */
export const removalReasons = {
  falsa: 'Parece un reporte falso.',
  dinero: 'Pide dinero por la mascota.',
  maltrato: 'Muestra maltrato animal.',
  ofensiva: 'Tiene contenido ofensivo o datos personales.',
  repetida: 'Ya había una publicación de la misma mascota.',
  otra: 'No cumple las normas de la comunidad.',
  suspension: 'La ocultamos porque tu cuenta está suspendida.',
} as const;

export const suspensionReasons = {
  falsas: 'Publicaste reportes falsos.',
  dinero: 'Pediste dinero por una mascota.',
  acoso: 'Otras personas reportaron acoso o amenazas.',
  maltrato: 'Publicaste maltrato animal.',
  normas: 'No cumpliste las normas de la comunidad.',
} as const;

export type Removal = {
  reason: keyof typeof removalReasons;
  /** Lo que quiso explicar quien administra la app. Puede ir vacío. */
  message: string;
};

export type Suspension = {
  reason: keyof typeof suspensionReasons;
  message: string;
  /** `null` si no tiene fecha de fin. */
  until: Date | null;
};

const readSuspension = ({ reason, message, until }: DocumentData): Suspension => ({
  reason,
  message,
  until: until?.toDate() ?? null,
});

/** Avisa si la cuenta está suspendida. `null` si no lo está o si aún no se sabe. */
export const watchSuspension = (uid: string, onChange: (state: Suspension | null) => void) =>
  onSnapshot(
    doc(db, 'suspensions', uid),
    (snapshot) => {
      const data = snapshot.data();
      onChange(data ? readSuspension(data) : null);
    },
    // Sin respuesta la app abre igual: las reglas del servidor siguen aplicando la suspensión.
    () => {},
  );
