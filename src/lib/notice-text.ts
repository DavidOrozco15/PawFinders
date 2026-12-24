import type { Notice } from './notices';
import type { Permission, PermissionPoint } from './permission';

/** "Toby" o "esta mascota". */
export const getPetName = (name: string) => name || 'esta mascota';

/** Nombres para usar dentro de una frase. Al comienzo, con `capitalize`. */
export const getFinderName = ({ finderName }: Pick<Notice, 'finderName'>) =>
  finderName || 'quien avisó';

export const getOwnerName = ({ ownerName, petName }: Pick<Notice, 'ownerName' | 'petName'>) =>
  ownerName || `el dueño de ${getPetName(petName)}`;

export const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);

/** Lo que se acepta en la casilla del formulario. */
export const getFinderPermission = (petName: string): Permission => ({
  label: `Autorizo compartir mi teléfono con el dueño de ${getPetName(petName)}`,
  points: [
    {
      icon: 'ojo',
      title: 'Solo lo ve esa persona',
      text: 'Lo usa para llamarte. No sale en la publicación.',
    },
    getWithdrawPoint('aviso'),
  ],
});

export const getWithdrawPoint = (from: 'aviso' | 'reclamo'): PermissionPoint => ({
  icon: 'devolver',
  title: 'Puedes dejar de compartirlo',
  text: `Lo haces desde este ${from}, cuando quieras. Ten en cuenta que ya pudo haber anotado tu número.`,
});

/** Lo que se acepta al confirmar "Compartir mi número". `who` es quien lo recibe. */
export const getSharePermission = (
  who: string,
  from: 'aviso' | 'reclamo' = 'aviso',
  /** El reclamo todavía no tiene respuesta. */
  waiting = false,
): Permission => ({
  label: `Autorizo compartir mi teléfono con ${who}`,
  points: [
    {
      icon: 'ojo',
      title: `Solo ${who} verá tu teléfono y tu nombre`,
      text: waiting
        ? 'Los verá si acepta tu reclamo, para llamarte. Nadie más los ve.'
        : 'Los usa para llamarte. Nadie más los ve.',
    },
    getWithdrawPoint(from),
  ],
});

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
