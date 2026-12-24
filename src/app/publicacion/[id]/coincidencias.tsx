import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { EmptyCard } from '@/components/empty-card';
import { LoadState } from '@/components/load-state';
import { MatchCard } from '@/components/match-card';
import { Intro } from '@/components/note';
import { PostMissing } from '@/components/post-missing';
import { Tip } from '@/components/tip';
import { colors, fonts, spacing } from '@/constants/theme';
import { usePostMatches } from '@/lib/match-list';
import { getOpenMatches, isMatchUnread } from '@/lib/match-text';
import { markMatch } from '@/lib/matches';
import { SIMILAR_DAYS, SIMILAR_KM } from '@/lib/nearby';
import { usePost } from '@/lib/posts';
import { useSession } from '@/lib/session';

/** PUB-08: encontradas que se parecen a un reporte propio. */
export default function CoincidenciasScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  const { data: matches, failed: matchesFailed } = usePostMatches(id);
  const focused = useIsFocused();

  const unread = matches?.filter(isMatchUnread).map((match) => match.id) ?? [];
  const unreadIds = unread.join();
  useEffect(() => {
    if (focused && uid) unread.forEach((matchId) => markMatch(uid, matchId));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Solo cuando llega otra sin abrir.
  }, [focused, uid, unreadIds]);

  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.ownerId !== uid || post.status !== 'perdida') {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }

  const name = post.name || 'tu mascota';
  const open = getOpenMatches(matches);
  const dismissed = matches?.filter(({ dismissedAt }) => dismissedAt) ?? [];
  return (
    <AccountScreen
      title={open.length > 0 ? `¿Alguna es ${name}?` : 'Encontradas parecidas'}
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/avisos')) }}>
      {!matches ? (
        <LoadState failed={matchesFailed} />
      ) : open.length > 0 ? (
        <>
          <Intro>
            Alguien las encontró a menos de {SIMILAR_KM} km. Mira bien la foto: puede ser otra
            mascota parecida.
          </Intro>
          <View style={styles.list}>
            {open.map((match, index) => (
              <MatchCard key={match.id} match={match} post={post} order={index} />
            ))}
          </View>
          <Tip icon="escudo" color={colors.turquesaClaro}>
            Si es {name}, abre la publicación y toca “Es mi mascota”. Nunca envíes dinero para que
            te la entreguen.
          </Tip>
        </>
      ) : (
        <EmptyCard title={dismissed.length > 0 ? 'No quedan por revisar' : 'Ninguna por ahora'}>
          Si alguien publica una encontrada parecida a {name}, a menos de {SIMILAR_KM} km y en los{' '}
          {SIMILAR_DAYS} días después de perderse, te avisamos.
        </EmptyCard>
      )}
      {dismissed.length > 0 ? (
        <View style={styles.list}>
          <Text accessibilityRole="header" style={styles.section}>
            Dijiste que no son
          </Text>
          {dismissed.map((match, index) => (
            <MatchCard key={match.id} match={match} post={post} order={index} />
          ))}
        </View>
      ) : null}
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  section: { marginTop: 4, fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tintaSuave },
});
