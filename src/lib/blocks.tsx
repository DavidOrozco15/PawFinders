import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { watchBlocks, type Block } from './blocked-people';
import type { Watched } from './use-watched';

type Blocks = Watched<Block[]> & {
  /** Ya se sabe a quién bloqueó, o no hay conexión para saberlo. */
  loaded: boolean;
  isBlocked: (uid: string) => boolean;
  /** CON-08: quita de una lista lo que es de personas bloqueadas. */
  hide: <T>(items: T[] | undefined, getPerson: (item: T) => string) => T[] | undefined;
};

const BlocksContext = createContext<Blocks | null>(null);

/** Va por fuera de las demás listas, porque todas esconden a las personas bloqueadas. */
export function BlocksProvider({ uid, children }: PropsWithChildren<{ uid: string | null }>) {
  const [saved, setSaved] = useState<{ uid: string; state: Watched<Block[]> } | null>(null);
  useEffect(() => {
    if (!uid) return;
    return watchBlocks(uid, (state) =>
      setSaved((current) => {
        // Al perder la conexión se conserva lo último que se supo.
        const known = current?.uid === uid ? current.state.data : undefined;
        return { uid, state: { failed: state.failed, data: state.data ?? known } };
      }),
    );
  }, [uid]);

  const state = saved && saved.uid === uid ? saved.state : { failed: false };
  const isBlocked = (person: string) => state.data?.some((block) => block.uid === person) ?? false;
  const value: Blocks = {
    ...state,
    loaded: state.failed || state.data !== undefined,
    isBlocked,
    hide: (items, getPerson) => items?.filter((item) => !isBlocked(getPerson(item))),
  };
  return <BlocksContext value={value}>{children}</BlocksContext>;
}

export function useBlocks() {
  const value = use(BlocksContext);
  if (!value) throw new Error('useBlocks necesita estar dentro de <BlocksProvider>.');
  return value;
}
