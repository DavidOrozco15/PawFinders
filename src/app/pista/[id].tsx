import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { ConfirmDelete } from '@/components/confirm-delete';
import { FieldError } from '@/components/field-error';
import { LoadState } from '@/components/load-state';
import { Logo } from '@/components/logo';
import { PhotoGallery } from '@/components/photo-gallery';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { enterFromBottom } from '@/lib/motion';
import { capitalize, getPetName } from '@/lib/notice-text';
import { matchSex } from '@/lib/pet-text';
import { usePost } from '@/lib/posts';
import { useSightings } from '@/lib/sighting-list';
import { deleteSighting, type Sighting } from '@/lib/sightings';
import { describeWhen } from '@/lib/trail';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';

/** CON-02: la pista que envió la persona, justo después y desde la pestaña Avisos. */
export default function PistaScreen() {
  const router = useRouter();
  /** `nueva`: se acaba de enviar y puede tardar un momento en llegar a la lista. */
  const { id, nueva } = useLocalSearchParams<{ id: string; nueva?: string }>();
  const { sent } = useSightings();
  const sighting = sent.data?.find((item) => item.id === id);
  if (sighting) return <SentSighting sighting={sighting} />;
  return (
    <AccountScreen
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/avisos')) }}>
      {sent.data && !nueva ? (
        <Hero icon="ojo" title="Esta pista ya no está">
          La eliminaste tú o la quitó su familia.
        </Hero>
      ) : (
        <LoadState failed={sent.failed} />
      )}
    </AccountScreen>
  );
}

function SentSighting({ sighting }: { sighting: Sighting }) {
  const router = useRouter();
  const now = useNow();
  const { data: post } = usePost(sighting.postId);
  const { busy, error, run } = useAction();
  const [confirming, setConfirming] = useState(false);
  const pet = getPetName(sighting.petName);
  const closed = post?.status === 'en-casa';

  const remove = async () => {
    if (await run(() => deleteSighting(sighting))) router.dismissTo('/avisos');
  };

  return (
    <AccountScreen
      title="Tu pista"
      back={{
        cerrar: true,
        onPress: () => (router.canGoBack() ? router.back() : router.dismissTo('/')),
      }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          {confirming ? (
            <ConfirmDelete
              question={`¿Eliminar esta pista de ${pet}? El dueño dejará de verla.`}
              onKeep={() => setConfirming(false)}
              onDelete={remove}
              deleting={busy}
            />
          ) : (
            <>
              <Button label="Volver al mapa" onPress={() => router.dismissTo('/mapa')} />
              <Button
                label="Eliminar esta pista"
                variant="peligro"
                onPress={() => setConfirming(true)}
              />
            </>
          )}
        </>
      }>
      <Animated.View entering={enterFromBottom} style={styles.hero}>
        <Logo height={150} color={colors.verdeProfundo} />
      </Animated.View>
      <View style={styles.text}>
        <Text accessibilityRole="header" style={styles.title}>
          {closed ? `${capitalize(pet)} ya está en casa` : 'Tu pista ya está en su recorrido'}
        </Text>
        <Text style={styles.detail}>
          {closed
            ? 'Su familia cerró el reporte. Gracias por ayudar.'
            : `El dueño de ${pet} ve el lugar y la hora, pero no tu nombre. Si vuelves a ${matchSex(post?.sex ?? null, 'verla')}, envía otra pista.`}
        </Text>
      </View>
      {sighting.photoPath ? (
        <PhotoGallery paths={[sighting.photoPath]} label="Foto de tu pista" style={styles.photo} />
      ) : null}
      <View style={styles.summary}>
        <Text style={styles.strong}>{sighting.place || 'Punto marcado en el mapa'}</Text>
        <Text style={styles.small}>{capitalize(describeWhen(sighting.seenAt, now))}</Text>
        {sighting.note ? <Text style={styles.small}>“{sighting.note}”</Text> : null}
        <Text style={styles.small}>
          {sighting.openedAt ? 'El dueño ya la vio' : 'El dueño aún no la ha visto'}
        </Text>
      </View>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: 240,
    borderRadius: radius.bloque,
    backgroundColor: colors.turquesa,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  detail: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
  photo: { height: 200, borderRadius: 24 },
  summary: { padding: spacing.md, gap: 4, borderRadius: 24, backgroundColor: colors.blanco },
  strong: { fontFamily: fonts.textoFuerte, fontSize: 16, lineHeight: 21, color: colors.tinta },
  small: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
});
