import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { isAnswerUnread } from './notice-text';
import { getNoticeId, watchNotices, type Notice } from './notices';
import { useSession } from './session';
import type { Watched } from './use-watched';

type Notices = {
  /** Avisos sobre las mascotas propias. */
  received: Watched<Notice[]>;
  /** Avisos que la persona envió. */
  sent: Watched<Notice[]>;
};

const initial: Notices = { received: { failed: false }, sent: { failed: false } };

const NoticesContext = createContext<Notices | null>(null);

/** Una sola conexión para las pestañas, los reportes y los avisos. */
export function NoticesProvider({ uid, children }: PropsWithChildren<{ uid: string | null }>) {
  const [saved, setSaved] = useState<{ uid: string; notices: Notices } | null>(null);

  useEffect(() => {
    if (!uid) return;
    const update = (changes: Partial<Notices>) =>
      setSaved((current) => ({
        uid,
        notices: { ...(current?.uid === uid ? current.notices : initial), ...changes },
      }));
    const stops = [
      watchNotices('ownerId', uid, (received) => update({ received })),
      watchNotices('finderId', uid, (sent) => update({ sent })),
    ];
    return () => stops.forEach((stop) => stop());
  }, [uid]);

  return (
    <NoticesContext value={saved && saved.uid === uid ? saved.notices : initial}>
      {children}
    </NoticesContext>
  );
}

export function useNotices() {
  const value = use(NoticesContext);
  if (!value) throw new Error('useNotices necesita estar dentro de <NoticesProvider>.');
  return value;
}

/** Avisos que recibió un reporte propio. */
export function usePostNotices(postId: string): Watched<Notice[]> {
  const { received } = useNotices();
  return { ...received, data: received.data?.filter((notice) => notice.postId === postId) };
}

/** Aviso que esta persona envió por un reporte. `data` es `null` si no ha enviado ninguno. */
export function useMyNotice(postId: string): Watched<Notice | null> {
  const { sent } = useNotices();
  const uid = useSession().user?.uid ?? '';
  const id = getNoticeId(postId, uid);
  return { ...sent, data: sent.data && (sent.data.find((notice) => notice.id === id) ?? null) };
}

/** Avisos sin abrir y respuestas sin ver. */
export function useUnreadCount(): number {
  const { received, sent } = useNotices();
  return (
    (received.data?.filter(({ openedAt }) => !openedAt).length ?? 0) +
    (sent.data?.filter(isAnswerUnread).length ?? 0)
  );
}
