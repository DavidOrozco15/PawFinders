import { useEffect, useState } from 'react';

import type { Watched } from './use-watched';

/** Lo que la persona recibió por sus reportes y lo que envió por los de otros. */
export type Mailbox<T> = { received: Watched<T[]>; sent: Watched<T[]> };

type Watch<T> = (uid: string, onChange: (state: Watched<T[]>) => void) => () => void;

/** Sigue en vivo las dos listas de una cuenta. Las funciones deben ser siempre las mismas. */
export function useMailbox<T>(
  uid: string | null,
  watchReceived: Watch<T>,
  watchSent: Watch<T>,
): Mailbox<T> {
  const [saved, setSaved] = useState<{ uid: string; mailbox: Mailbox<T> } | null>(null);

  useEffect(() => {
    if (!uid) return;
    const update = (changes: Partial<Mailbox<T>>) =>
      setSaved((current) => ({
        uid,
        mailbox: { ...(current?.uid === uid ? current.mailbox : empty), ...changes },
      }));
    const stops = [
      watchReceived(uid, (received) => update({ received })),
      watchSent(uid, (sent) => update({ sent })),
    ];
    return () => stops.forEach((stop) => stop());
  }, [uid, watchReceived, watchSent]);

  return saved && saved.uid === uid ? saved.mailbox : empty;
}

const empty = { received: { failed: false }, sent: { failed: false } };
