import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { useBlocks } from './blocks';
import { watchMatches, type Match } from './matches';
import type { Watched } from './use-watched';

const MatchesContext = createContext<Watched<Match[]> | null>(null);

/** Una sola conexión para las pestañas, el panel de búsqueda y las coincidencias. */
export function MatchesProvider({ uid, children }: PropsWithChildren<{ uid: string | null }>) {
  const [saved, setSaved] = useState<{ uid: string; state: Watched<Match[]> } | null>(null);
  useEffect(() => {
    if (!uid) return;
    return watchMatches(uid, (state) => setSaved({ uid, state }));
  }, [uid]);
  const state = saved && saved.uid === uid ? saved.state : { failed: false };
  const { hide } = useBlocks();
  const visible = { ...state, data: hide(state.data, ({ foundOwnerId }) => foundOwnerId) };
  return <MatchesContext value={visible}>{children}</MatchesContext>;
}

export function useMatches() {
  const value = use(MatchesContext);
  if (!value) throw new Error('useMatches necesita estar dentro de <MatchesProvider>.');
  return value;
}

/** Encontradas que se parecen a un reporte propio, de la más nueva a la más vieja. */
export function usePostMatches(postId: string): Watched<Match[]> {
  const state = useMatches();
  const data = state.data
    ?.filter(({ lostId }) => lostId === postId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return { ...state, data };
}
