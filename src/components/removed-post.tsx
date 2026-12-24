import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { ConfirmDelete } from '@/components/confirm-delete';
import { FieldError } from '@/components/field-error';
import { Photo } from '@/components/photo';
import { Tip } from '@/components/tip';
import { colors } from '@/constants/theme';
import { removalReasons } from '@/lib/moderation';
import { deletePost, type Post } from '@/lib/posts';
import { useAction } from '@/lib/use-action';

/** SEG-09: publicación retirada desde el panel. Solo la abre su dueño. */
export function RemovedPost({ post, onBack }: { post: Post; onBack: () => void }) {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [confirming, setConfirming] = useState(false);
  const { reason, message } = post.removal ?? { reason: 'otra', message: '' };

  const remove = async () => {
    if (await run(() => deletePost(post))) router.dismissTo('/mis-publicaciones');
  };

  return (
    <AccountScreen
      back={{ onPress: onBack }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          {confirming ? (
            <ConfirmDelete
              question="¿Eliminar este reporte? No se puede deshacer."
              onKeep={() => setConfirming(false)}
              onDelete={remove}
              deleting={busy}
            />
          ) : (
            <>
              <Button
                label="Pedir que la revisen"
                onPress={() =>
                  router.push({ pathname: '/escribenos', params: { tipo: 'apelacion' } })
                }
              />
              <Button
                label="Eliminar reporte"
                variant="peligro"
                onPress={() => setConfirming(true)}
              />
            </>
          )}
        </>
      }>
      <Photo
        path={post.photoPath}
        label={post.name ? `Foto de ${post.name}` : 'Foto de la mascota'}
        icon="huella"
        iconSize={72}
        style={styles.photo}
      />
      <Hero icon="ojo" title="Retiramos esta publicación" color={colors.amarilloClaro}>
        {removalReasons[reason]} Nadie más la ve en el mapa, en las listas ni en su página web.
      </Hero>
      {message ? <Tip icon="mensaje">{message}</Tip> : null}
    </AccountScreen>
  );
}

const styles = StyleSheet.create({ photo: { height: 200, borderRadius: 32 } });
