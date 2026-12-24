import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getAsk } from '@/lib/freshness';
import { enterFromBottom } from '@/lib/motion';
import { confirmPost, type Post } from '@/lib/posts';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';

type StillSearchingProps = { post: Post; inCard?: boolean; urgentOnly?: boolean };

/**
 * BUS-07: "¿Sigues buscando a Luna?", o el botón para volver al mapa. No muestra nada si el reporte está al
 * día. `inCard`: va dentro de la tarjeta del reporte. `urgentOnly`: deja de insistir una semana después de
 * salir del mapa.
 */
export function StillSearching({ post, inCard = false, urgentOnly = false }: StillSearchingProps) {
  const router = useRouter();
  const now = useNow();
  const { busy, error, run } = useAction();
  const [answered, setAnswered] = useState(false);
  const ask = getAsk(post, now);

  if (!ask || (urgentOnly && !ask.urgent)) {
    return answered ? (
      <Tip icon="listo" color={colors.turquesaClaro}>
        Listo, está en el mapa. Te preguntamos otra vez en una semana.
      </Tip>
    ) : null;
  }

  const keep = async () => {
    if (await run(() => confirmPost(post.id))) setAnswered(true);
  };

  return (
    <Animated.View entering={enterFromBottom} style={[styles.card, inCard && styles.inCard]}>
      <View style={styles.texts}>
        <Text accessibilityRole="header" style={styles.title}>
          {ask.title}
        </Text>
        <Text style={styles.detail}>{ask.detail}</Text>
      </View>
      {error ? <FieldError>{error}</FieldError> : null}
      <View style={styles.buttons}>
        <Button label={ask.keep} loading={busy} onPress={keep} />
        <Button
          label={ask.close}
          variant="texto"
          disabled={busy}
          onPress={() =>
            router.push({ pathname: '/publicacion/[id]/cerrar', params: { id: post.id } })
          }
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.amarilloClaro,
  },
  inCard: { borderRadius: 20 },
  texts: { gap: 4 },
  title: { fontFamily: fonts.titulo, fontSize: 21, lineHeight: 25, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 21, color: colors.tinta },
  buttons: { gap: 4 },
});
