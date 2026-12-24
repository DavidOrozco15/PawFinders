import { useSyncExternalStore } from 'react';

/** Reemplaza la red del teléfono en las pruebas de pantallas. */
const listeners = new Set<() => void>();

export const network = {
  offline: false,
  setOffline(offline: boolean) {
    network.offline = offline;
    listeners.forEach((listener) => listener());
  },
  reconnect: () => listeners.forEach((listener) => listener()),
  reset() {
    network.offline = false;
    listeners.clear();
  },
};

export const fakeNetworkModule = {
  isOffline: async () => network.offline,
  requireNetwork: async () => {
    if (network.offline) throw Object.assign(new Error('Sin conexión'), { code: 'unavailable' });
  },
  useOffline: () => useSyncExternalStore(fakeNetworkModule.onReconnect, () => network.offline),
  wakeFirestore: jest.fn(async () => {}),
  onReconnect: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
