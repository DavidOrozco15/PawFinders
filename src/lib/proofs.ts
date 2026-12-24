import { doc, serverTimestamp, updateDoc, type DocumentData } from 'firebase/firestore';

import { db } from './firebase';
import { requireNetwork } from './network';
import type { Notice } from './notices';
import { deletePhoto, storePhoto, type PhotoDraft } from './photos';
import { withDeadline } from './saving';

/** Pregunta del dueño que solo sabe responder quien tiene a la mascota. */
export type ProofQuestion = {
  text: string;
  askedAt: Date;
  /** Cuántas preguntas ha hecho en este aviso, con esta. */
  times: number;
  /** Vacía mientras no haya respuesta. */
  answer: string;
  answeredAt: Date | null;
};

/** Foto del momento. Debe mostrar `code` escrito en un papel, para que no sirva una foto vieja. */
export type ProofPhoto = {
  code: string;
  askedAt: Date;
  times: number;
  photoPath: string | null;
  answeredAt: Date | null;
};

/** Máximo de preguntas y de fotos por aviso. El mismo está en `firebase/firestore.rules`. */
export const MAX_PROOFS = 3;
export const MAX_QUESTION = 200;
export const MAX_ANSWER = 300;

const readDates = (data: DocumentData) => ({
  askedAt: data.askedAt.toDate(),
  answeredAt: data.answeredAt?.toDate() ?? null,
});

/** Los avisos que nadie ha puesto a prueba no tienen estos campos. */
export const readProofs = ({ question, livePhoto, ownerSeenAt }: DocumentData) => ({
  question: question ? ({ ...question, ...readDates(question) } as ProofQuestion) : null,
  livePhoto: livePhoto ? ({ ...livePhoto, ...readDates(livePhoto) } as ProofPhoto) : null,
  ownerSeenAt: (ownerSeenAt?.toDate() ?? null) as Date | null,
});

const update = async ({ id }: Notice, changes: DocumentData) => {
  await withDeadline(updateDoc(doc(db, 'notices', id), changes));
};

/** Entre 100 y 999, para que siempre tenga tres cifras. */
const createCode = () => String(100 + Math.floor(Math.random() * 900));

/** El dueño pregunta. Una pregunta nueva reemplaza a la anterior, que ya debe tener respuesta. */
export async function askQuestion(notice: Notice, text: string) {
  await requireNetwork();
  await update(notice, {
    question: {
      text: text.trim(),
      askedAt: serverTimestamp(),
      times: (notice.question?.times ?? 0) + 1,
      answer: '',
      answeredAt: null,
    },
  });
}

/** El dueño pide una foto con un número nuevo. La anterior se borra. */
export async function askPhoto(notice: Notice) {
  await requireNetwork();
  await update(notice, {
    livePhoto: {
      code: createCode(),
      askedAt: serverTimestamp(),
      times: (notice.livePhoto?.times ?? 0) + 1,
      photoPath: null,
      answeredAt: null,
    },
  });
  deletePhoto(notice.livePhoto?.photoPath ?? null);
}

/** Quien avisó responde una sola vez: así nadie prueba una respuesta tras otra. */
export async function answerQuestion(notice: Notice, answer: string) {
  await requireNetwork();
  await update(notice, {
    'question.answer': answer.trim(),
    'question.answeredAt': serverTimestamp(),
  });
}

/** `onUploaded` recibe la foto que ya subió, para no enviarla otra vez si algo falla después. */
export async function sendLivePhoto(
  notice: Notice,
  photo: PhotoDraft,
  onUploaded: (path: string) => void,
) {
  await requireNetwork();
  const folder = `notices/${notice.ownerId}/${notice.finderId}/${notice.postId}`;
  const photoPath = await storePhoto(folder, photo);
  if (photoPath) onUploaded(photoPath);
  await update(notice, {
    'livePhoto.photoPath': photoPath,
    'livePhoto.answeredAt': serverTimestamp(),
  });
}
