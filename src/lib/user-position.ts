import { useIsFocused } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { isLocationAllowed, watchPosition, type Position } from './location';
import { rememberTestPosition } from './test-position';

type State = {
  /** `null` mientras se averigua. */
  allowed: boolean | null;
  position: Position | null;
  /** Hay permiso, pero el teléfono no responde dónde está. */
  failed: boolean;
};

/** Plazo para la primera ubicación. */
const DEADLINE = 15_000;

let state: State = { allowed: null, position: null, failed: false };
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function update(changes: Partial<State>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

let users = 0;
let stopWatching: (() => void) | null = null;
let run = 0;

function stop() {
  run++;
  stopWatching?.();
  stopWatching = null;
}

async function start() {
  stop();
  const current = run;
  const allowed = await isLocationAllowed().catch(() => false);
  if (current !== run) return;
  if (!allowed) {
    update({ allowed, position: null, failed: false });
    return;
  }
  update({ allowed, failed: false });
  const fail = () => {
    if (!state.position) update({ failed: true });
  };
  const deadline = setTimeout(fail, DEADLINE);
  const unwatch = watchPosition((position) => {
    clearTimeout(deadline);
    update({ position, failed: false });
    rememberTestPosition(position.coords);
  }, fail);
  stopWatching = () => {
    clearTimeout(deadline);
    unwatch();
  };
}

/** Vuelve a revisar el permiso y a buscar la ubicación. */
export const refreshPosition = start;

/**
 * MAP-02 y REN-06: dónde está la persona. El GPS se lee solo con la app abierta y en las pantallas
 * que usan este hook.
 */
export function useUserPosition(): State {
  // `useFocusEffect` no avisa en la primera pantalla después de iniciar sesión.
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    users++;
    if (users === 1) start();
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') start();
      else stop();
    });
    return () => {
      appState.remove();
      users--;
      if (users === 0) stop();
    };
  }, [focused]);
  return useSyncExternalStore(subscribe, () => state);
}

/** Última ubicación que leyó alguna pantalla. No prende el GPS. */
export const usePosition = () => useSyncExternalStore(subscribe, () => state.position);
