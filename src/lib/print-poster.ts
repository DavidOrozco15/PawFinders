import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';

import { describePublicPost } from '../../functions/public-post.js';

import { getPhotoUrl } from './photos';
import { getPostUrl } from './post-url';
import type { Post } from './posts';
import { renderPoster } from './poster-html';
import { getQrPath } from './qr';
import { UserError } from './saving';

/** La hoja se arma sin internet, así que lleva la foto y las letras adentro. */
async function readPhoto(path: string) {
  const copy = new File(Paths.cache, `cartel-${Date.now()}.jpg`);
  try {
    const file = await File.downloadFileAsync(await getPhotoUrl(path), copy);
    return `data:image/jpeg;base64,${await file.base64()}`;
  } catch {
    throw new UserError('No pudimos cargar la foto. Revisa tu conexión e intenta otra vez.');
  } finally {
    if (copy.exists) copy.delete();
  }
}

async function readFont(font: number) {
  try {
    const { localUri } = await Asset.fromModule(font).downloadAsync();
    return localUri ? await new File(localUri).base64() : null;
  } catch {
    // Sin la fuente, el cartel sale con la letra del teléfono.
    return null;
  }
}

/**
 * BUS-05: abre la pantalla de impresión del teléfono. En Android ahí mismo se elige "Guardar como
 * PDF" o una impresora.
 */
export async function printPoster(post: Post) {
  const [photo, title, text] = await Promise.all([
    readPhoto(post.photoPath),
    readFont(Fredoka_600SemiBold),
    readFont(Nunito_800ExtraBold),
  ]);
  const html = renderPoster(describePublicPost(post), {
    photo,
    qr: getQrPath(getPostUrl(post.id)),
    fonts: { title, text },
  });
  await Print.printAsync({ html });
}
