import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { useBlocks } from './blocks';
import { markNearAlert, watchNearAlerts, type NearAlert } from './near-alerts';
import { useSession } from './session';
import type { Watched } from './use-watched';

const NearAlertsContext = createContext<Watched<NearAlert[]> | null>(null);

/** Una sola conexión para las pestañas y los reportes. */
export function NearAlertsProvider({ uid, children }: PropsWithChildren<{ uid: string | null }>) {
  const [saved, setSaved] = useState<{ uid: string; state: Watched<NearAlert[]> } | null>(null);
  useEffect(() => {
    if (!uid) return;
    return watchNearAlerts(uid, (state) => setSaved({ uid, state }));
  }, [uid]);
  const state = saved && saved.uid === uid ? saved.state : { failed: false };
  const { hide } = useBlocks();
  const visible = { ...state, data: hide(state.data, ({ ownerId }) => ownerId) };
  return <NearAlertsContext value={visible}>{children}</NearAlertsContext>;
}

export function useNearAlerts() {
  const value = use(NearAlertsContext);
  if (!value) throw new Error('useNearAlerts necesita estar dentro de <NearAlertsProvider>.');
  return value;
}

/** Al abrir un reporte, su aviso de cercanía queda como visto. */
export function useOpenNearAlert(postId: string) {
  const uid = useSession().user?.uid;
  const { data } = useNearAlerts();
  const unread = data?.some((alert) => alert.postId === postId && !alert.openedAt) ?? false;
  useEffect(() => {
    if (uid && unread) markNearAlert(uid, postId);
  }, [uid, postId, unread]);
}
