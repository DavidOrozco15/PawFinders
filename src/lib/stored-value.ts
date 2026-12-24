import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import { useSession } from './session';

type State<T> = { uid: string | null; loaded: boolean; value: T };

/** Dato de cada cuenta que vive solo en este teléfono y sobrevive al cerrar la app. */
export function createStoredValue<T>(
  name: string,
  empty: T,
  /** Pone al día lo que guardó una versión anterior de la app. */
  upgrade: (saved: T) => T = (saved) => saved,
) {
  let state: State<T> = { uid: null, loaded: false, value: empty };
  const listeners = new Set<() => void>();
  const getKey = (uid: string) => `${name}:${uid}`;

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const setState = (next: State<T>) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  let loading: { uid: string; work: Promise<void> } | null = null;
  const load = (uid: string) => {
    if (loading?.uid !== uid) loading = { uid, work: read(uid) };
    return loading.work;
  };

  const read = async (uid: string) => {
    if (state.uid === uid) return;
    setState({ uid, loaded: false, value: empty });
    const saved = await AsyncStorage.getItem(getKey(uid)).catch(() => null);
    if (state.uid !== uid || state.loaded) return;
    setState({ uid, loaded: true, value: saved ? upgrade(JSON.parse(saved)) : empty });
  };

  return {
    /** Estado de la última cuenta que lo abrió. */
    get: () => state,

    /** Trae lo guardado de esta cuenta. Llámalo antes de cambiar un valor a partir del anterior. */
    load,

    /** Termina cuando el teléfono lo guardó. Si falla, sigue en memoria mientras la app esté abierta. */
    async save(uid: string, value: T) {
      setState({ uid, loaded: true, value });
      const work =
        value === empty
          ? AsyncStorage.removeItem(getKey(uid))
          : AsyncStorage.setItem(getKey(uid), JSON.stringify(value));
      await work.catch(() => {});
    },

    use(): { loaded: boolean; value: T } {
      const uid = useSession().user?.uid;
      useEffect(() => {
        if (uid) load(uid);
      }, [uid]);
      const current = useSyncExternalStore(subscribe, () => state);
      return current.uid === uid ? current : { loaded: false, value: empty };
    },
  };
}
