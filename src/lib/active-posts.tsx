import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { useBlocks } from './blocks';
import { isOffMap } from './freshness';
import { useOffline, wakeFirestore } from './network';
import { watchActivePosts, type Post } from './posts';

type State = {
  posts?: Post[];
  /** El servidor no respondió y no hay reportes para mostrar. */
  failed: boolean;
  /** Desde cuándo los reportes pueden estar atrasados, o `null` si están al día. */
  staleSince: Date | null;
};

type ActivePosts = State & {
  /** El teléfono no tiene ninguna red. */
  offline: boolean;
  retry: () => Promise<void>;
};

const initial: State = { failed: false, staleSince: null };

/** Al volver a la app la conexión se corta y se repone sola: tan breve, no vale la pena avisar. */
const STALE_DELAY = 4_000;
/** Plazo para la primera respuesta del servidor. */
const FIRST_DEADLINE = 12_000;

const ActivePostsContext = createContext<ActivePosts | null>(null);

/** Una sola conexión para el inicio, el mapa y la lista. `uid` es `null` si aún no se puede leer. */
export function ActivePostsProvider({ uid, children }: PropsWithChildren<{ uid: string | null }>) {
  const offline = useOffline();
  const [attempt, setAttempt] = useState(0);
  const key = uid && `${uid}:${attempt}`;
  const [saved, setSaved] = useState<{ key: string; state: State } | null>(null);

  useEffect(() => {
    if (!key) return;
    let state = initial;
    const update = (changes: Partial<State>) => {
      state = { ...state, ...changes };
      setSaved({ key, state });
    };
    const fail = () => {
      if (!state.posts) update({ failed: true });
    };
    const deadline = setTimeout(fail, FIRST_DEADLINE);
    let staleTimer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribe = watchActivePosts(
      (active, synced) => {
        // BUS-07: nadie ha dicho en 30 días que siga vigente.
        const posts = active.filter((post) => !isOffMap(post));
        if (synced) {
          clearTimeout(deadline);
          clearTimeout(staleTimer);
          staleTimer = undefined;
          update({ posts, failed: false, staleSince: null });
        } else if (state.posts) {
          update({ posts });
          const since = new Date();
          staleTimer ??= setTimeout(() => update({ staleSince: since }), STALE_DELAY);
        }
        // Antes de la primera respuesta, el teléfono solo conoce unos pocos: no son la lista.
        else if (posts.length === 0) fail();
      },
      () => {
        // Firebase no vuelve a intentar después de un error.
        if (state.posts) update({ staleSince: new Date() });
        else fail();
      },
    );
    return () => {
      clearTimeout(deadline);
      clearTimeout(staleTimer);
      unsubscribe();
    };
  }, [key]);

  // Sin red se avisa de una vez, sin esperar a que Firestore lo note.
  const [offlineSince, setOfflineSince] = useState<Date | null>(null);
  if (offline !== (offlineSince !== null)) setOfflineSince(offline ? new Date() : null);

  const state = saved && saved.key === key ? saved.state : initial;
  const { loaded, hide } = useBlocks();
  const value: ActivePosts = {
    // CON-08: espera a saber a quién bloqueó, para no mostrar sus reportes ni un instante.
    posts: loaded ? hide(state.posts, ({ ownerId }) => ownerId) : undefined,
    failed: state.failed || (offline && !state.posts),
    staleSince: state.staleSince ?? offlineSince,
    offline,
    retry: async () => {
      await wakeFirestore();
      setAttempt((current) => current + 1);
    },
  };
  return <ActivePostsContext value={value}>{children}</ActivePostsContext>;
}

export function useActivePosts() {
  const value = use(ActivePostsContext);
  if (!value) throw new Error('useActivePosts necesita estar dentro de <ActivePostsProvider>.');
  return value;
}
