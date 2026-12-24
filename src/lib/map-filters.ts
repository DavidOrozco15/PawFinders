import { useSyncExternalStore } from 'react';

import { defaultFilters, type Filters } from './nearby';

let filters = defaultFilters;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function setMapFilters(next: Filters) {
  filters = next;
  listeners.forEach((listener) => listener());
}

/** Filtros que comparten el mapa y la lista. Duran mientras la app esté abierta. */
export const useMapFilters = () => useSyncExternalStore(subscribe, () => filters);
