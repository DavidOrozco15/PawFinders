import type { DocumentData } from 'firebase/firestore';

/** El día cambia a la medianoche de Colombia, igual que en las reglas. */
const getDay = (time: number) => new Date(time - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** SEG-08: cuántos avisos o pistas envió hoy la persona, según su anotación. */
export const countToday = (limit: DocumentData | undefined): number =>
  limit && getDay(limit.last.toMillis()) === getDay(Date.now()) ? limit.count : 0;
