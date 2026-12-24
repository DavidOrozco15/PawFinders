import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Photo } from '@/components/photo';
import { colors, fonts, spacing } from '@/constants/theme';
import { describeTraits } from '@/lib/match-text';
import { dismissMatch, type Match } from '@/lib/matches';
import { enterInOrder } from '@/lib/motion';
import { describeDistance } from '@/lib/nearby';
import { describePet } from '@/lib/pet-text';
import type { Post } from '@/lib/posts';
import { describeElapsed } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';

type MatchCardProps = { match: Match; post: Post; order: number };

/** PUB-08: una encontrada que puede ser la mascota de la persona. */
export function MatchCard({ match, post, order }: MatchCardProps) {
  const router = useRouter();
  const now = useNow();
  const { busy, error, run } = useAction();
  const pet = describePet(match);
  const dismissed = match.dismissedAt !== null;
  const open = () => router.push({ pathname: '/publicacion/[id]', params: { id: match.foundId } });
  const dismiss = (value: boolean) => run(() => dismissMatch(post.ownerId, match.id, value));

  return (
    <Animated.View entering={enterInOrder(order)} style={styles.card}>
      <Photo
        path={match.photoPath}
        label={`Foto de la encontrada: ${pet}`}
        icon="huella"
        iconSize={72}
        style={[styles.photo, dismissed && styles.photoDismissed]}
      />
      <View style={styles.texts}>
        <Text style={styles.name}>{pet}</Text>
        <Text style={styles.detail}>
          Apareció {describeElapsed(match.foundAt, now)}
          {match.place ? ` en ${match.place}` : ''}, a {describeDistance(match.distance)} de donde
          se perdió
        </Text>
      </View>
      {error ? <FieldError>{error}</FieldError> : null}
      {dismissed ? (
        <Button
          label="Me equivoqué, puede ser"
          variant="texto"
          loading={busy}
          onPress={() => dismiss(false)}
        />
      ) : (
        <>
          <View style={styles.traits}>
            {describeTraits(match, post).map((trait) => (
              <Text key={trait} style={styles.trait}>
                {trait}
              </Text>
            ))}
          </View>
          <View style={styles.buttons}>
            <View style={styles.button}>
              <Button
                label={`No es ${post.sex === 'macho' ? 'él' : 'ella'}`}
                variant="suave"
                loading={busy}
                onPress={() => dismiss(true)}
              />
            </View>
            <View style={styles.button}>
              <Button label="Puede ser" onPress={open} />
            </View>
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.sm, gap: spacing.sm, borderRadius: 30, backgroundColor: colors.blanco },
  photo: { height: 220, borderRadius: 22 },
  photoDismissed: { height: 120, opacity: 0.6 },
  texts: { paddingHorizontal: 4, gap: 4 },
  name: { fontFamily: fonts.titulo, fontSize: 22, lineHeight: 26, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 21, color: colors.tintaSuave },
  traits: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trait: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.turquesaClaro,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    color: colors.tinta,
  },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  button: { flex: 1 },
});
