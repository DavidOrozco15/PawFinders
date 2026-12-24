import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform, ToastAndroid } from 'react-native';

import { auth } from './firebase';
import { dropPhotos, keepPhoto } from './kept-photos';
import { isOffline, onReconnect } from './network';
import { isFoundDraft, restoreDraft, toNewPost, upgradeDraft, type PostDraft } from './post-draft';
import { PostLimitError, publishPost } from './posts';
import { isConnectionError } from './saving';
import { createStoredValue } from './stored-value';

/**
 * PUB-05: reporte que se publicará solo cuando vuelva internet. Con un `problem`, espera a que la
 * persona decida: `limite` es que ya se publicaron 2 ese día.
 */
export type PendingPost = { draft: PostDraft; problem: 'limite' | 'error' | null };

/** Cada cuánto se insiste si hay red, pero el servidor no responde. */
const RETRY = 30_000;

const none: PendingPost[] = [];
const store = createStoredValue<PendingPost[]>('pendientes', none, (items) =>
  items.map((item) => ({ ...item, draft: upgradeDraft(item.draft) })),
);

const getItems = (uid: string) => {
  const { uid: current, value } = store.get();
  return current === uid ? value : none;
};

const saveItems = (uid: string, items: PendingPost[]) =>
  store.save(uid, items.length > 0 ? items : none);

const changeItem = (uid: string, id: string, changes: Partial<PendingPost>) =>
  saveItems(
    uid,
    getItems(uid).map((item) => (item.draft.id === id ? { ...item, ...changes } : item)),
  );

const removeItem = (uid: string, id: string) =>
  saveItems(
    uid,
    getItems(uid).filter((item) => item.draft.id !== id),
  );

export const usePendingPosts = () => {
  const { loaded, value: pending } = store.use();
  return { loaded, pending };
};

let sending: Promise<void> | null = null;
const sendingListeners = new Set<() => void>();

function setSending(next: Promise<void> | null) {
  sending = next;
  sendingListeners.forEach((listener) => listener());
}

/** Hay un envío en curso. Mientras tanto, un reporte pendiente no se debe corregir ni eliminar. */
export const useSending = () =>
  useSyncExternalStore(
    (listener) => {
      sendingListeners.add(listener);
      return () => sendingListeners.delete(listener);
    },
    () => sending !== null,
  );

const announce = (message: string) => {
  if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.LONG);
};

/** Copia el borrador a la lista de envío. Termina cuando ya quedó guardado en el teléfono. */
export async function queueDraft(uid: string, draft: PostDraft) {
  await store.load(uid);
  const photos = await Promise.all(
    draft.photos.map(async ({ path, uri }) => ({
      path,
      uri: uri && (await keepPhoto(uri, draft.id)),
    })),
  );
  const others = getItems(uid).filter((item) => item.draft.id !== draft.id);
  await saveItems(uid, [...others, { draft: { ...draft, photos }, problem: null }]);
}

/** Reportes por enviar de una cuenta. */
export async function getPendingIds(uid: string) {
  await store.load(uid);
  return getItems(uid).map(({ draft }) => draft.id);
}

export async function discardPending(uid: string, id: string) {
  await removeItem(uid, id);
  dropPhotos(id);
}

/** Devuelve un pendiente al formulario. Reemplaza el borrador que haya. */
export async function reopenPending(uid: string, { draft }: PendingPost) {
  await restoreDraft(uid, draft);
  await removeItem(uid, draft.id);
}

async function sendAll(uid: string) {
  if (await isOffline()) return;
  await store.load(uid);
  for (;;) {
    const item = getItems(uid).find(({ problem }) => !problem);
    if (!item) return;
    const { draft } = item;
    const name =
      draft.name.trim() || (isFoundDraft(draft) ? 'la mascota que encontraste' : 'tu mascota');
    const post = toNewPost(draft);
    try {
      if (!post) throw new Error('El reporte está incompleto.');
      await publishPost(uid, post, draft.uploadedPhotos, (uploadedPhotos) => {
        changeItem(uid, draft.id, { draft: { ...draft, uploadedPhotos } });
      });
    } catch (error) {
      // Sin conexión, o si la persona cerró la sesión, se intenta otra vez más tarde.
      if (isConnectionError(error) || auth.currentUser?.uid !== uid) return;
      const problem = error instanceof PostLimitError ? 'limite' : 'error';
      await changeItem(uid, draft.id, { problem });
      announce(`No pudimos publicar el reporte de ${name}. Míralo en Mis publicaciones.`);
      continue;
    }
    await discardPending(uid, draft.id);
    announce(`El reporte de ${name} ya está publicado.`);
  }
}

/** Envía los pendientes, uno por uno. Si ya hay un envío en curso, espera ese. */
export function sendPending(uid: string): Promise<void> {
  if (!sending) setSending(sendAll(uid).finally(() => setSending(null)));
  return sending ?? Promise.resolve();
}

export async function retryPending(uid: string, id: string) {
  await changeItem(uid, id, { problem: null });
  await sendPending(uid);
}

/** Envía los pendientes al abrir la app, al volver a ella y apenas vuelve la red. */
export function useOutbox(uid: string | null) {
  const { pending } = usePendingPosts();
  const waiting = pending.some(({ problem }) => !problem);

  useEffect(() => {
    if (!uid) return;
    return onReconnect(() => sendPending(uid));
  }, [uid]);

  useEffect(() => {
    if (!uid || !waiting) return;
    const send = () => sendPending(uid);
    send();
    const timer = setInterval(send, RETRY);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') send();
    });
    return () => {
      clearInterval(timer);
      appState.remove();
    };
  }, [uid, waiting]);
}
