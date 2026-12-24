import { useRootNavigationState, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { moveAlertZone, watchAlertSettings, type AlertZone } from './alert-settings';
import {
  getPushPermission,
  isPushAvailable,
  registerDevice,
  showInForeground,
  watchDevice,
  watchTaps,
  type PushPermission,
} from './push';
import { useSession } from './session';
import { createStoredValue } from './stored-value';
import { usePosition } from './user-position';

/** Pantallas que muestran el permiso: cuando una lo pide, todas se enteran. */
const listeners = new Set<(permission: PushPermission) => void>();

function refresh() {
  if (!isPushAvailable) return;
  getPushPermission().then(
    (permission) => listeners.forEach((listener) => listener(permission)),
    () => {},
  );
}

/** Permiso de este teléfono. `null` mientras se averigua o donde no hay notificaciones. */
export function usePushPermission() {
  const [permission, setPermission] = useState<PushPermission | null>(null);
  useEffect(() => {
    listeners.add(setPermission);
    refresh();
    // Se puede cambiar en los ajustes del teléfono.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      subscription.remove();
      listeners.delete(setPermission);
    };
  }, []);
  return { permission, refresh };
}

/** La pregunta ya se le mostró a esta cuenta en este teléfono. */
const asked = createStoredValue('avisos-pedidos', false);
// El compilador de React solo reconoce un hook si su nombre es `use` y algo más.
const useAsked = asked.use;

/** EST-01: al entrar por primera vez, explica las notificaciones antes de pedirlas. Lo hace una vez. */
export function useFirstPushRequest() {
  const router = useRouter();
  const uid = useSession().user?.uid;
  const { permission } = usePushPermission();
  const { loaded, value: done } = useAsked();
  useEffect(() => {
    if (!uid || !loaded || done || permission !== 'sin-pedir') return;
    asked.save(uid, true);
    router.push('/activar-avisos');
  }, [uid, loaded, done, permission, router]);
}

/** NOT-02: recibe las notificaciones de la cuenta y abre la pantalla de la que se toque. */
export function usePush(uid: string | null) {
  const router = useRouter();
  const mounted = Boolean(useRootNavigationState()?.key);
  const { permission } = usePushPermission();

  useEffect(() => {
    if (!uid || permission !== 'activo') return;
    showInForeground();
    // Sin internet falla: se intenta la próxima vez que se abra la app.
    registerDevice(uid).catch(() => {});
    return watchDevice(uid);
  }, [uid, permission]);

  useEffect(() => {
    if (!uid || !mounted || !isPushAvailable) return;
    return watchTaps((path) => router.push(path as Href));
  }, [uid, mounted, router]);
}

/** NOT-01: con la app abierta, mantiene al día la última ubicación si la persona la eligió como zona. */
export function useZoneSync(uid: string | null) {
  const position = usePosition();
  const [saved, setSaved] = useState<{ uid: string; zone: AlertZone } | null>(null);
  useEffect(() => {
    if (!uid) return;
    return watchAlertSettings(uid, ({ data }) =>
      setSaved(data?.zone ? { uid, zone: data.zone } : null),
    );
  }, [uid]);
  useEffect(() => {
    if (uid && saved?.uid === uid && position) moveAlertZone(uid, saved.zone, position.coords);
  }, [uid, saved, position]);
}
