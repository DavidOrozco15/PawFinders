import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { watchAnnouncements, type Announcement } from './announcements';
import { useSession } from './session';
import { createStoredValue } from './stored-value';
import { useNow } from './use-now';
import type { Watched } from './use-watched';

/** Los que la persona ya abrió. Basta con saberlo en este teléfono. */
const opened = createStoredValue<string[]>('anuncios-abiertos', []);
// El compilador de React solo reconoce un hook si su nombre es `use` y algo más.
const useOpened = opened.use;

type AnnouncementState = Watched<Announcement[]> & { isUnread: (id: string) => boolean };

const AnnouncementsContext = createContext<AnnouncementState | null>(null);

/** Una sola conexión para Inicio, Avisos y la lista. */
export function AnnouncementsProvider({
  uid,
  children,
}: PropsWithChildren<{ uid: string | null }>) {
  const now = useNow();
  const [saved, setSaved] = useState<{ uid: string; state: Watched<Announcement[]> } | null>(null);
  useEffect(() => {
    if (!uid) return;
    return watchAnnouncements(uid, (state) => setSaved({ uid, state }));
  }, [uid]);
  const { loaded, value } = useOpened();
  const state = saved && saved.uid === uid ? saved.state : { failed: false };
  return (
    <AnnouncementsContext
      value={{
        ...state,
        // Con la app abierta también se vencen.
        data: state.data?.filter(({ until }) => until >= now),
        isUnread: (id) => loaded && !value.includes(id),
      }}>
      {children}
    </AnnouncementsContext>
  );
}

export function useAnnouncements() {
  const value = use(AnnouncementsContext);
  if (!value) throw new Error('useAnnouncements necesita estar dentro de <AnnouncementsProvider>.');
  return value;
}

/** Al abrir un anuncio queda como visto. */
export function useOpenAnnouncement(id: string) {
  const uid = useSession().user?.uid;
  const { data, isUnread } = useAnnouncements();
  const unread = Boolean(data?.some((item) => item.id === id)) && isUnread(id);
  useEffect(() => {
    if (!uid || !unread || !data) return;
    // Olvida los que ya no existen, para que la lista no crezca.
    const current = opened.get().value.filter((other) => data.some((item) => item.id === other));
    opened.save(uid, [...current, id]);
  }, [uid, unread, data, id]);
}
