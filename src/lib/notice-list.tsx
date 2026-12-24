import { createContext, use, type PropsWithChildren } from 'react';

import { useAnnouncements } from './announcement-list';
import { useBlocks } from './blocks';
import { useClaims } from './claim-list';
import { isClaimAnswerUnread } from './claim-text';
import { watchComplaints } from './complaints';
import { getAsk } from './freshness';
import { useMatches } from './match-list';
import { isMatchUnread } from './match-text';
import { useNearAlerts } from './near-alert-list';
import { isAnswerUnread, isNoticeUnread } from './notice-text';
import { getNoticeId, watchNotices, type Notice } from './notices';
import { useMyPosts } from './posts';
import { useSession } from './session';
import { useSightings } from './sighting-list';
import { useMailbox, type Mailbox } from './use-mailbox';
import { useWatched, type Watched } from './use-watched';

const NoticesContext = createContext<Mailbox<Notice> | null>(null);

type OnChange = (state: Watched<Notice[]>) => void;
const watchReceived = (uid: string, onChange: OnChange) => watchNotices('ownerId', uid, onChange);
const watchSent = (uid: string, onChange: OnChange) => watchNotices('finderId', uid, onChange);

/** Una sola conexión para las pestañas, los reportes y los avisos. */
export function NoticesProvider({ uid, children }: PropsWithChildren<{ uid: string | null }>) {
  const { hide } = useBlocks();
  const { received, sent } = useMailbox(uid, watchReceived, watchSent);
  const visible = { ...received, data: hide(received.data, ({ finderId }) => finderId) };
  return <NoticesContext value={{ received: visible, sent }}>{children}</NoticesContext>;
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

/**
 * Avisos, pistas, reclamos, parecidas, mascotas cercanas y anuncios sin abrir, respuestas sin ver y
 * reportes por confirmar.
 */
export function useUnreadCount(): number {
  const { received, sent } = useNotices();
  const { received: sightings } = useSightings();
  const claims = useClaims();
  const { data: near } = useNearAlerts();
  const { data: matches } = useMatches();
  const { data: posts } = useMyPosts();
  const { data: announcements, isUnread } = useAnnouncements();
  const { data: complaints } = useWatched(watchComplaints);
  return (
    (announcements?.filter(({ id }) => isUnread(id)).length ?? 0) +
    (complaints?.filter(({ unread }) => unread).length ?? 0) +
    (posts?.filter((post) => getAsk(post)?.urgent).length ?? 0) +
    (matches?.filter(isMatchUnread).length ?? 0) +
    (near?.filter(({ openedAt }) => !openedAt).length ?? 0) +
    (received.data?.filter(isNoticeUnread).length ?? 0) +
    (sightings.data?.filter(({ openedAt }) => !openedAt).length ?? 0) +
    (sent.data?.filter(isAnswerUnread).length ?? 0) +
    (claims.received.data?.filter(({ openedAt }) => !openedAt).length ?? 0) +
    (claims.sent.data?.filter(isClaimAnswerUnread).length ?? 0)
  );
}
