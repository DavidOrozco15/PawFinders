import { useEffect, useState } from 'react';

import { useSession } from './session';

/** `failed`: no hay conexión y tampoco una copia de los datos. */
export type Watched<T> = { data?: T; failed: boolean };

export type Watch<T> = (uid: string, onChange: (state: Watched<T>) => void) => () => void;

/** Sigue en vivo datos de la persona que inició sesión. */
export function useWatched<T>(watch: Watch<T>): Watched<T> {
  const uid = useSession().user?.uid;
  const [state, setState] = useState<{ uid: string; value: Watched<T> } | null>(null);
  useEffect(() => {
    if (!uid) return;
    return watch(uid, (value) => setState({ uid, value }));
  }, [uid, watch]);
  return state && state.uid === uid ? state.value : { failed: false };
}
