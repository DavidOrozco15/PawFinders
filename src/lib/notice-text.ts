import type { Notice } from './notices';

/** "Toby" o "esta mascota". */
export const getPetName = (name: string) => name || 'esta mascota';

/** Nombres para usar dentro de una frase. Al comienzo, con `capitalize`. */
export const getFinderName = ({ finderName }: Pick<Notice, 'finderName'>) =>
  finderName || 'quien avisó';

export const getOwnerName = ({ ownerName, petName }: Pick<Notice, 'ownerName' | 'petName'>) =>
  ownerName || `el dueño de ${getPetName(petName)}`;

export const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);

/** Lo que se acepta en la casilla del formulario. */
export const getFinderShareText = (petName: string) =>
  `Autorizo compartir mi teléfono solo con el dueño de ${getPetName(petName)}, para que me llame.`;

/** Lo que se acepta al confirmar "Compartir mi número". `who` es quien lo recibe. */
export const getShareText = (who: string, from: 'aviso' | 'reclamo' = 'aviso') =>
  `Solo ${who} verá tu teléfono y tu nombre, para llamarte. Los demás no los verán. Puedes dejar de compartirlos desde este ${from}, aunque ya pudo haber anotado tu número.`;

/** Última novedad para quien avisó: el dueño compartió su número o dio las gracias. */
export function getAnswerDate({ ownerContact, thankedAt }: Notice): Date | null {
  const dates = [ownerContact?.sharedAt, thankedAt].filter((date) => date instanceof Date);
  return dates.length > 0 ? new Date(Math.max(...dates.map((date) => date.getTime()))) : null;
}

export function isAnswerUnread(notice: Notice): boolean {
  const answer = getAnswerDate(notice);
  return answer !== null && (!notice.finderSeenAt || notice.finderSeenAt < answer);
}

/** "2 avisos, 1 nuevo". */
export function describeNotices(notices: Notice[]): string {
  const unread = notices.filter(({ openedAt }) => !openedAt).length;
  const total = `${notices.length} aviso${notices.length === 1 ? '' : 's'}`;
  return unread > 0 ? `${total}, ${unread} nuevo${unread === 1 ? '' : 's'}` : total;
}

/** "Laura", "Laura y Andrés" o "Laura, Andrés y Eva". */
export function joinNames(names: string[]): string {
  const last = names.at(-1) ?? '';
  const others = names.slice(0, -1).join(', ');
  // "Laura e Inés": la "y" cambia antes del sonido "i".
  const and = /^h?[ií](?![aeou])/i.test(last) ? 'e' : 'y';
  return others ? `${others} ${and} ${last}` : last;
}
