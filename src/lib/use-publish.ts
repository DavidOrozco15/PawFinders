import { useRouter } from 'expo-router';
import { useState } from 'react';

import { isOffline } from './network';
import { queueDraft } from './outbox';
import { changeSameDraft, clearSameDraft, toNewPost, type PostDraft } from './post-draft';
import { PostLimitError, publishPost } from './posts';
import { getSaveErrorMessage, isConnectionError } from './saving';
import { useSession } from './session';

/** PUB-03 y PUB-05: publica un borrador completo. Sin internet, queda por enviar. */
export function usePublish() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publish = async (draft: PostDraft) => {
    setError(null);
    const post = toNewPost(draft);
    if (!post) return;

    const goTo = (pathname: '/publicar/listo' | '/publicar/pendiente') => {
      // Primero se sale del formulario: sin borrador, llevaría a elegir otra mascota.
      // Al volver se llega al inicio, no al formulario.
      if (router.canDismiss()) router.dismissAll();
      router.push({ pathname, params: { id: draft.id } });
      clearSameDraft(uid, draft);
    };
    const saveForLater = async () => {
      await queueDraft(uid, draft);
      goTo('/publicar/pendiente');
    };

    setPublishing(true);
    if (await isOffline()) {
      await saveForLater();
      return;
    }
    try {
      await publishPost(uid, post, draft.uploadedPhotos, (uploadedPhotos) =>
        changeSameDraft(draft, { uploadedPhotos }),
      );
    } catch (cause) {
      if (isConnectionError(cause)) {
        await saveForLater();
        return;
      }
      setPublishing(false);
      if (cause instanceof PostLimitError) router.push('/publicar/limite');
      else setError(getSaveErrorMessage(cause));
      return;
    }
    goTo('/publicar/listo');
  };

  return { publishing, error, publish };
}
