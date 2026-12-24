import {
  collection,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where,
  type DocumentData,
} from 'firebase/firestore';

import { db } from './firebase';
import type { Watched } from './use-watched';

export type AnnouncementKind = 'evento' | 'noticia' | 'consejo';

/** Evento, noticia o consejo que el dueño de la app publica para todos, desde su panel web. */
export type Announcement = {
  id: string;
  kind: AnnouncementKind;
  title: string;
  text: string;
  photoPath: string | null;
  /** Solo los eventos: cuándo empieza y dónde. */
  startsAt: Date | null;
  place: string;
  /** Dirección `https`, o vacía. */
  link: string;
  /** Después de esta hora deja de verse. */
  until: Date;
  createdAt: Date;
};

const readAnnouncement = (id: string, data: DocumentData): Announcement => ({
  id,
  kind: data.kind,
  title: data.title,
  text: data.text,
  photoPath: data.photoPath,
  startsAt: data.startsAt?.toDate() ?? null,
  place: data.place,
  link: data.link,
  until: data.until.toDate(),
  createdAt: data.createdAt.toDate(),
});

/** Los que siguen vigentes, en vivo, del más reciente al más antiguo. */
export const watchAnnouncements = (
  _uid: string,
  onChange: (state: Watched<Announcement[]>) => void,
) =>
  onSnapshot(
    query(
      collection(db, 'announcements'),
      where('until', '>=', Timestamp.now()),
      orderBy('until', 'desc'),
    ),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Sin respuesta del servidor, una lista vacía no prueba que no haya anuncios.
      if (snapshot.empty && snapshot.metadata.fromCache) onChange({ failed: true });
      else {
        const announcements = snapshot.docs.map((item) => readAnnouncement(item.id, item.data()));
        announcements.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        onChange({ data: announcements, failed: false });
      }
    },
    () => onChange({ failed: true }),
  );
