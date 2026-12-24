import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Photo } from '@/components/photo';
import { colors, fonts, spacing } from '@/constants/theme';
import { usePost } from '@/lib/posts';

/** Confirmación. El cartel llega con el módulo 9. */
export default function ListoScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = usePost(id);
  const goHome = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <AccountScreen
      back={{ cerrar: true, onPress: goHome }}
      footer={
        <>
          <Button
            label="Ir al panel de búsqueda"
            onPress={() =>
              router.replace({ pathname: '/publicacion/[id]/busqueda', params: { id } })
            }
          />
          <Button
            label="Ver primeros pasos"
            variant="suave"
            onPress={() => router.replace({ pathname: '/publicacion/[id]/pasos', params: { id } })}
          />
          <Button label="Volver al inicio" variant="texto" onPress={goHome} />
        </>
      }>
      <Animated.View entering={FadeInDown.duration(340)}>
        <Photo
          path={post?.photoPath ?? null}
          label="Foto del reporte"
          icon="huella"
          iconSize={96}
          style={styles.photo}
        />
        <Text style={styles.badge}>Reporte publicado</Text>
      </Animated.View>
      <View style={styles.text}>
        <Text accessibilityRole="header" style={styles.title}>
          {post?.name
            ? `El reporte de ${post.name} ya está publicado`
            : 'Tu reporte ya está publicado'}
        </Text>
        <Text style={styles.detail}>
          Otras personas con cuenta en PawFinders ya lo pueden ver. Tu teléfono no aparece.
        </Text>
      </View>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  photo: { height: 280, borderRadius: 32 },
  badge: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 17,
    overflow: 'hidden',
    backgroundColor: colors.amarillo,
    fontFamily: fonts.textoFuerte,
    fontSize: 15,
    color: colors.tinta,
  },
  text: { gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  detail: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
});
