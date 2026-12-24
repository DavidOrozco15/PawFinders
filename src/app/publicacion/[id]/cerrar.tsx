import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { FieldError } from '@/components/field-error';
import { Intro, TextGroup } from '@/components/note';
import { Photo } from '@/components/photo';
import { PostMissing } from '@/components/post-missing';
import { colors, fonts, spacing } from '@/constants/theme';
import { enterFromBottom } from '@/lib/motion';
import { matchSex, isActive } from '@/lib/pet-text';
import { closePost, usePost, type Return } from '@/lib/posts';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';

/** PUB-07: confirma que la mascota ya está en casa. */
export default function CerrarScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  const [returnedBy, setReturnedBy] = useState<Return | null>(null);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  // Mientras se cierra, el reporte ya puede llegar como cerrado antes de pasar al reencuentro.
  if (post.ownerId !== uid || (!isActive(post) && !closing)) {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }

  const found = post.status === 'encontrada' || post.returnedBy === 'familia';
  const options = [
    { value: 'aviso', label: 'Con un aviso' },
    { value: 'sola', label: `Volvió ${matchSex(post.sex, 'sola')}` },
    { value: 'busqueda', label: `${matchSex(post.sex, 'La')} encontré yo` },
  ] as const;

  const close = async () => {
    setError(null);
    setClosing(true);
    try {
      await closePost(id, found ? 'familia' : returnedBy);
      router.replace({ pathname: '/publicacion/[id]/reencuentro', params: { id } });
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
      setClosing(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Photo
        path={post.photoPath}
        label={post.name ? `Foto de ${post.name}` : 'Foto de la mascota'}
        icon="huella"
        iconSize={96}
        style={styles.photo}
      />
      <Animated.View
        entering={enterFromBottom}
        style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
        <TextGroup>
          <Text accessibilityRole="header" style={styles.title}>
            {found ? '¿Ya está con su familia?' : `¿${post.name || 'Tu mascota'} ya está en casa?`}
          </Text>
          <Intro>
            Cerramos el reporte y dejamos de mostrar el lugar y los detalles. No se puede volver a
            abrir.
          </Intro>
        </TextGroup>
        {found ? null : (
          <Chips
            label="¿Cómo volvió? (opcional)"
            options={options}
            value={returnedBy}
            onChange={setReturnedBy}
          />
        )}
        <View style={styles.buttons}>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button
            label={found ? `Sí, ya ${matchSex(post.sex, 'la')} entregué` : 'Sí, ya está en casa'}
            onPress={close}
            loading={closing}
          />
          <Button
            label="Todavía no"
            variant="texto"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            disabled={closing}
          />
        </View>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.hueso },
  content: { flexGrow: 1 },
  photo: { flexGrow: 1, minHeight: 320 },
  sheet: {
    marginTop: -32,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: 20,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: colors.hueso,
  },
  title: { fontFamily: fonts.titulo, fontSize: 29, lineHeight: 33, color: colors.tinta },
  buttons: { gap: 10 },
});
