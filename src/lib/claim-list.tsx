import { createContext, use, type PropsWithChildren } from 'react';

import { useBlocks } from './blocks';
import { getClaimId, watchClaims, type Claim } from './claims';
import { useSession } from './session';
import { useMailbox, type Mailbox } from './use-mailbox';
import type { Watched } from './use-watched';

const ClaimsContext = createContext<Mailbox<Claim> | null>(null);

type OnChange = (state: Watched<Claim[]>) => void;
const watchReceived = (uid: string, onChange: OnChange) => watchClaims('keeperId', uid, onChange);
const watchSent = (uid: string, onChange: OnChange) => watchClaims('claimantId', uid, onChange);

/** Una sola conexión para las pestañas, los reportes y los reclamos. */
export function ClaimsProvider({ uid, children }: PropsWithChildren<{ uid: string | null }>) {
  const { hide } = useBlocks();
  const { received, sent } = useMailbox(uid, watchReceived, watchSent);
  const visible = { ...received, data: hide(received.data, ({ claimantId }) => claimantId) };
  return <ClaimsContext value={{ received: visible, sent }}>{children}</ClaimsContext>;
}

export function useClaims() {
  const value = use(ClaimsContext);
  if (!value) throw new Error('useClaims necesita estar dentro de <ClaimsProvider>.');
  return value;
}

/** Reclamos que recibió una mascota que la persona cuida. */
export function usePostClaims(postId: string): Watched<Claim[]> {
  const { received } = useClaims();
  return { ...received, data: received.data?.filter((claim) => claim.postId === postId) };
}

/** Reclamo que esta persona envió por una mascota. `data` es `null` si no ha enviado ninguno. */
export function useMyClaim(postId: string): Watched<Claim | null> {
  const { sent } = useClaims();
  const uid = useSession().user?.uid ?? '';
  const id = getClaimId(postId, uid);
  return { ...sent, data: sent.data && (sent.data.find((claim) => claim.id === id) ?? null) };
}
