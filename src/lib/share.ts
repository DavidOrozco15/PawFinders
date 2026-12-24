import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { Linking, Share } from 'react-native';

import { describePublicPost } from '../../functions/public-post.js';

import { getPostUrl } from './post-url';
import type { Post } from './posts';
import { UserError } from './saving';

/** CON-07: mensaje para otras personas. Solo lleva lo que también muestra la página. */
export function getShareText(post: Post): string {
  const { found, subject, pet, when, area, pronoun } = describePublicPost(post);
  return [
    found ? 'Encontraron a esta mascota y buscan a su familia.' : `Se busca a ${subject}.`,
    `${pet}. ${when}.${area ? ` Zona: ${area}.` : ''}`,
    `${found ? 'Si sabes de quién es' : `Si ${pronoun} viste`}, avisa aquí: ${getPostUrl(post.id)}`,
  ].join('\n');
}

export async function shareOnWhatsApp(post: Post) {
  try {
    await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(getShareText(post))}`);
  } catch {
    throw new UserError('No pudimos abrir WhatsApp. Prueba con “Más apps” o copia el enlace.');
  }
}

export async function shareWithOtherApps(post: Post) {
  await Share.share({ message: getShareText(post) });
}

export async function copyLink(post: Post) {
  await Clipboard.setStringAsync(getPostUrl(post.id));
}

/** Abre la lista de apps del teléfono con la imagen del cartel. */
export async function sendPoster(uri: string) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new UserError('Este teléfono no permite enviar la imagen.');
  }
  await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: 'Enviar el cartel' });
}
