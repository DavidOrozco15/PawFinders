import * as Network from 'expo-network';
import { disableNetwork, enableNetwork } from 'firebase/firestore';

import { db } from './firebase';

/** `true` solo si el teléfono sabe que no tiene ninguna red, como en modo avión. */
export async function isOffline() {
  try {
    return (await Network.getNetworkStateAsync()).isConnected === false;
  } catch {
    return false;
  }
}

/** Sin red falla de una vez, en lugar de hacer esperar a la persona. */
export async function requireNetwork() {
  if (await isOffline()) throw Object.assign(new Error('Sin conexión'), { code: 'unavailable' });
}

/** Avisa cada vez que vuelve la red, con Firestore listo para usarla. */
export function onReconnect(listener: () => void) {
  let connected: boolean | undefined;
  const subscription = Network.addNetworkStateListener(async ({ isConnected }) => {
    const back = isConnected && !connected;
    connected = isConnected;
    if (!back) return;
    // Tras varios fallos, Firestore espera hasta un minuto para reconectarse. Esto lo despierta.
    await disableNetwork(db);
    await enableNetwork(db);
    listener();
  });
  return () => subscription.remove();
}
