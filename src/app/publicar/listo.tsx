import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { HouseLogo } from '@/components/house-logo';
import { Photo } from '@/components/photo';
import { Tile } from '@/components/tile';
import { colors, fonts, spacing } from '@/constants/theme';
import { usePost } from '@/lib/posts';

/** Confirmación, con lo que más ayuda en las primeras horas. */
export default function ListoScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = usePost(id);
  const goHome = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (post?.status === 'encontrada') return <FoundPublished id={id} onClose={goHome} />;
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
      <View style={styles.tiles}>
        <Tile
          href={{ pathname: '/publicacion/[id]/cartel', params: { id } }}
          icon="cartel"
          label="Compartir el cartel"
          color={colors.amarillo}
        />
        <Tile
          href={{ pathname: '/publicacion/[id]/pasos', params: { id } }}
          icon="lista"
          label="Ver primeros pasos"
          color={colors.turquesa}
        />
      </View>
    </AccountScreen>
  );
}

/** PUB-08. */
function FoundPublished({ id, onClose }: { id: string; onClose: () => void }) {
  const router = useRouter();
  return (
    <AccountScreen
      back={{ cerrar: true, onPress: onClose }}
      footer={
        <>
          <Button
            label="Ver en el mapa"
            onPress={() =>
              router.dismissTo({ pathname: '/mapa', params: { id, vez: String(Date.now()) } })
            }
          />
          <Button
            label="Compartir el cartel"
            variant="urgente"
            icon={<Icon name="cartel" />}
            onPress={() => router.push({ pathname: '/publicacion/[id]/cartel', params: { id } })}
          />
          <Button
            label="Ver la publicación"
            variant="suave"
            onPress={() => router.replace({ pathname: '/publicacion/[id]', params: { id } })}
          />
          <Button label="Volver al inicio" variant="texto" onPress={onClose} />
        </>
      }>
      <Animated.View entering={FadeInDown.duration(340)} style={styles.house}>
        <HouseLogo background={colors.turquesa} height={150} />
      </Animated.View>
      <View style={styles.text}>
        <Text accessibilityRole="header" style={styles.title}>
          Gracias por cuidarla
        </Text>
        <Text style={styles.detail}>
          Ya aparece en verde en el mapa. Quien diga que es suya tendrá que contarte una seña que no
          se ve en la foto.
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
  house: {
    height: 260,
    borderRadius: 32,
    backgroundColor: colors.turquesa,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  detail: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
});
