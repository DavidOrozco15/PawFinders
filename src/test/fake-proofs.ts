import type { Notice } from '@/lib/notices';
import type { PhotoDraft } from '@/lib/photos';

import { fakeNotices } from './fake-notices';

/** Reemplaza las pruebas contra estafas en las pantallas, sobre los avisos en memoria. */
export const fakeProofsModule = {
  MAX_PROOFS: 3,
  MAX_QUESTION: 200,
  MAX_ANSWER: 300,
  askQuestion: jest.fn(async ({ id, question }: Notice, text: string) =>
    fakeNotices.change(id, {
      question: {
        text,
        askedAt: new Date(),
        times: (question?.times ?? 0) + 1,
        answer: '',
        answeredAt: null,
      },
    }),
  ),
  askPhoto: jest.fn(async ({ id, livePhoto }: Notice) =>
    fakeNotices.change(id, {
      livePhoto: {
        code: '482',
        askedAt: new Date(),
        times: (livePhoto?.times ?? 0) + 1,
        photoPath: null,
        answeredAt: null,
      },
    }),
  ),
  answerQuestion: jest.fn(async ({ id, question }: Notice, answer: string) =>
    fakeNotices.change(id, {
      question: question && { ...question, answer, answeredAt: new Date() },
    }),
  ),
  sendLivePhoto: jest.fn(async ({ id, livePhoto }: Notice, { uri }: PhotoDraft) =>
    fakeNotices.change(id, {
      livePhoto: livePhoto && { ...livePhoto, photoPath: uri, answeredAt: new Date() },
    }),
  ),
};
