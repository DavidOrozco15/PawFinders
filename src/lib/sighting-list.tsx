import { createContext, use, type PropsWithChildren } from 'react';

import { useBlocks } from './blocks';
import { watchSightings, type Sighting } from './sightings';
import { useMailbox, type Mailbox } from './use-mailbox';
import type { Watched } from './use-watched';

const SightingsContext = createContext<Mailbox<Sighting> | null>(null);

type OnChange = (state: Watched<Sighting[]>) => void;
const watchReceived = (uid: string, onChange: OnChange) => watchSightings('ownerId', uid, onChange);
const watchSent = (uid: string, onChange: OnChange) => watchSightings('spotterId', uid, onChange);

/** Una sola conexión para las pestañas, el panel de búsqueda y el recorrido. */
export function SightingsProvider({ uid, children }: PropsWithChildren<{ uid: string | null }>) {
  const { hide } = useBlocks();
  const { received, sent } = useMailbox(uid, watchReceived, watchSent);
  const visible = { ...received, data: hide(received.data, ({ spotterId }) => spotterId) };
  return <SightingsContext value={{ received: visible, sent }}>{children}</SightingsContext>;
}

export function useSightings() {
  const value = use(SightingsContext);
  if (!value) throw new Error('useSightings necesita estar dentro de <SightingsProvider>.');
  return value;
}

/** Pistas que recibió un reporte propio. */
export function usePostSightings(postId: string): Watched<Sighting[]> {
  const { received } = useSightings();
  return { ...received, data: received.data?.filter((sighting) => sighting.postId === postId) };
}
