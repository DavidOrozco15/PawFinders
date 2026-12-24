import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { PostMissing } from '@/components/post-missing';
import { Poster } from '@/components/poster';
import { colors, fonts } from '@/constants/theme';
import { usePost, type Post } from '@/lib/posts';
import { printPoster } from '@/lib/print-poster';
import { sendPoster } from '@/lib/share';
import { useAction } from '@/lib/use-action';

/** BUS-05: cartel con código QR para WhatsApp o para imprimir. */
export default function CartelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post, failed } = usePost(id);
  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.status === 'en-casa') {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <PosterScreen post={post} />;
}

function PosterScreen({ post }: { post: Post }) {
  const router = useRouter();
  const poster = useRef<HostInstance>(null);
  const [photoReady, setPhotoReady] = useState(false);
  const send = useAction();
  const print = useAction();
  const error = send.error ?? print.error;
  const busy = send.busy || print.busy;

  return (
    <AccountScreen
      title={post.name ? `Cartel de ${post.name}` : 'Cartel con código QR'}
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button
            label="Enviar por WhatsApp"
            icon={<Icon name="compartir" color={photoReady && !busy ? colors.blanco : undefined} />}
            // Antes de que cargue la foto, la imagen saldría sin ella.
            disabled={!photoReady || print.busy}
            loading={send.busy}
            onPress={() =>
              send.run(async () =>
                sendPoster(await captureRef(poster, { format: 'jpg', quality: 0.92 })),
              )
            }
          />
          <Button
            label="Guardar PDF para imprimir"
            variant="suave"
            icon={<Icon name="cartel" />}
            disabled={send.busy}
            loading={print.busy}
            onPress={() => print.run(() => printPoster(post))}
          />
        </>
      }>
      <View style={styles.frame}>
        <Poster ref={poster} post={post} onPhotoReady={() => setPhotoReady(true)} />
      </View>
      <Text style={styles.note}>
        El cartel no lleva teléfonos. El código abre una página con la foto y la zona, sin el punto
        exacto.
      </Text>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  frame: {
    marginHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borde,
    overflow: 'hidden',
  },
  note: {
    fontFamily: fonts.texto,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    color: colors.tintaSuave,
  },
});
