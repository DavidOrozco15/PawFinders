import * as Network from 'expo-network';
import { disableNetwork, enableNetwork } from 'firebase/firestore';
import { useEffect, useState } from 'react';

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

/** Tras varios fallos, Firestore espera hasta un minuto para reconectarse. Esto lo despierta. */
export async function wakeFirestore() {
  await disableNetwork(db);
  await enableNetwork(db);
}

/** `true` mientras el teléfono no tenga ninguna red. */
export function useOffline(): boolean {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let active = true;
    isOffline().then((value) => active && setOffline(value));
    const subscription = Network.addNetworkStateListener(({ isConnected }) => {
      active = false;
      setOffline(isConnected === false);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return offline;
}

/** Avisa cada vez que vuelve la red, con Firestore listo para usarla. */
export function onReconnect(listener: () => void) {
  let connected: boolean | undefined;
  const subscription = Network.addNetworkStateListener(async ({ isConnected }) => {
    const back = isConnected && !connected;
    connected = isConnected;
    if (!back) return;
    await wakeFirestore();
    listener();
  });
  return () => subscription.remove();
}
