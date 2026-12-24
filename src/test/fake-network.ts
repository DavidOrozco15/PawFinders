/** Reemplaza la red del teléfono en las pruebas de pantallas. */
const listeners = new Set<() => void>();

export const network = {
  offline: false,
  reconnect: () => listeners.forEach((listener) => listener()),
  reset() {
    network.offline = false;
    listeners.clear();
  },
};

export const fakeNetworkModule = {
  isOffline: async () => network.offline,
  onReconnect: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
