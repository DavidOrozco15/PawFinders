import type { Claim } from './claims';
import { getWithdrawPoint } from './notice-text';
import type { Permission } from './permission';

/** Nombres para usar dentro de una frase. Al comienzo, con `capitalize`. */
export const getClaimantName = ({ claimantName }: Pick<Claim, 'claimantName'>) =>
  claimantName || 'quien la reclama';

export const getKeeperName = ({ keeperName }: Pick<Claim, 'keeperName'>) =>
  keeperName || 'quien la cuida';

/** Lo que se acepta en la casilla del formulario. */
export const claimPermission: Permission = {
  label: 'Autorizo compartir mi teléfono con quien cuida a la mascota',
  points: [
    {
      icon: 'ojo',
      title: 'Solo lo ve si acepta tu reclamo',
      text: 'Lo usa para llamarte. Nadie más lo ve.',
    },
    getWithdrawPoint('reclamo'),
  ],
};

/** Última novedad para quien reclamó: la respuesta o el teléfono de quien cuida a la mascota. */
export function getClaimNewsDate({ answeredAt, keeperContact }: Claim): Date | null {
  return keeperContact?.sharedAt ?? answeredAt;
}

export function isClaimAnswerUnread(claim: Claim): boolean {
  const news = getClaimNewsDate(claim);
  return news !== null && (!claim.claimantSeenAt || claim.claimantSeenAt < news);
}

/** "2 reclamos, 1 nuevo". */
export function describeClaims(claims: Pick<Claim, 'openedAt'>[]): string {
  const unread = claims.filter(({ openedAt }) => !openedAt).length;
  const total = `${claims.length} reclamo${claims.length === 1 ? '' : 's'}`;
  return unread > 0 ? `${total}, ${unread} nuevo${unread === 1 ? '' : 's'}` : total;
}
