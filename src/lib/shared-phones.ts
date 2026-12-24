import { useClaims } from './claim-list';
import { getClaimantName } from './claim-text';
import { withdrawClaimantPhoneIfAny, withdrawKeeperPhone } from './claims';
import { useNotices } from './notice-list';
import { getFinderName, getOwnerName, getPetName } from './notice-text';
import { withdrawPhone } from './notices';

/** PRI-02: teléfono que la persona comparte hoy con alguien. */
export type PhoneShare = {
  key: string;
  personId: string;
  who: string;
  why: string;
  withdraw: () => Promise<void>;
};

/**
 * PER-03: con quién comparte su teléfono, en avisos y en reclamos que recibió. El de los reclamos que
 * envió va aparte, en cada reclamo: se lee con `useClaimantContact`.
 */
export function useSharedPhones(): PhoneShare[] {
  const notices = useNotices();
  const claims = useClaims();
  return [
    ...(notices.sent.data ?? [])
      .filter(({ finderContact }) => finderContact)
      .map((notice) => ({
        key: `enviado-${notice.id}`,
        personId: notice.ownerId,
        who: getOwnerName(notice),
        why: `Por tu aviso de ${getPetName(notice.petName)}`,
        withdraw: () => withdrawPhone(notice, 'finder'),
      })),
    ...(notices.received.data ?? [])
      .filter(({ ownerContact }) => ownerContact)
      .map((notice) => ({
        key: `recibido-${notice.id}`,
        personId: notice.finderId,
        who: getFinderName(notice),
        why: `Por su aviso de ${getPetName(notice.petName)}`,
        withdraw: () => withdrawPhone(notice, 'owner'),
      })),
    ...(claims.received.data ?? [])
      .filter(({ keeperContact }) => keeperContact)
      .map((claim) => ({
        key: `reclamo-${claim.id}`,
        personId: claim.claimantId,
        who: getClaimantName(claim),
        why: 'Por su reclamo de una mascota que cuidas',
        withdraw: () => withdrawKeeperPhone(claim),
      })),
  ];
}

/** CON-08: al bloquear a alguien, esa persona deja de ver el teléfono que se le compartió. */
export function useWithdrawFrom() {
  const shares = useSharedPhones();
  const { sent } = useClaims();
  return async (personId: string) => {
    for (const share of shares) if (share.personId === personId) await share.withdraw();
    for (const claim of sent.data ?? []) {
      if (claim.keeperId === personId) await withdrawClaimantPhoneIfAny(claim);
    }
  };
}
