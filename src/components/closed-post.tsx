import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { ConfirmDelete } from '@/components/confirm-delete';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { colors, fonts, spacing } from '@/constants/theme';
import { deletePost, type Post } from '@/lib/posts';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';
import { describeDate } from '@/lib/time-text';

/** Reporte cerrado: solo dice que la mascota volvió, sin el lugar ni los detalles. */
export function ClosedPost({ post, onBack }: { post: Post; onBack: () => void }) {
  const router = useRouter();
  const own = useSession().user?.uid === post.ownerId;
  /** La cuidaba alguien que la encontró. */
  const found = post.returnedBy === 'familia';
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setError(null);
    setDeleting(true);
    try {
      await deletePost(post);
      router.dismissTo('/mis-publicaciones');
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
      setDeleting(false);
    }
  };

  return (
    <AccountScreen
      back={{ onPress: onBack }}
      footer={
        own ? (
          <>
            {error ? <FieldError>{error}</FieldError> : null}
            {confirming ? (
              <ConfirmDelete
                question="¿Eliminar este reporte? No se puede deshacer."
                onKeep={() => setConfirming(false)}
                onDelete={remove}
                deleting={deleting}
              />
            ) : (
              <Button
                label="Eliminar reporte"
                variant="peligro"
                icon={<Icon name="borrar" color={colors.error} />}
                onPress={() => setConfirming(true)}
              />
            )}
          </>
        ) : (
          <Button label="Volver" onPress={onBack} />
        )
      }>
      <Photo
        path={post.photoPath}
        label={post.name ? `Foto de ${post.name}` : 'Foto de la mascota'}
        icon="huella"
        iconSize={96}
        style={styles.photo}
      />
      <View style={styles.text}>
        <Text style={styles.badge}>En casa</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {found ? 'Ya está con su familia' : `${post.name || 'Esta mascota'} ya está en casa`}
        </Text>
        <Text style={styles.detail}>
          {own
            ? `Cerraste este reporte${post.closedAt ? ` el ${describeDate(post.closedAt)}` : ''}. Ya no muestra el lugar ni los detalles.`
            : found
              ? 'Quien la cuidaba cerró esta publicación. Gracias por estar pendiente.'
              : 'Su familia cerró este reporte. Gracias por estar pendiente.'}
        </Text>
      </View>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  photo: { height: 320, borderRadius: 32 },
  text: { gap: 14 },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: colors.verdeProfundo,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    color: colors.blanco,
  },
  title: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  detail: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
});
