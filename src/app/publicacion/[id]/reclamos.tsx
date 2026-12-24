import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { ClaimCard } from '@/components/claim-card';
import { LoadState } from '@/components/load-state';
import { PostMissing } from '@/components/post-missing';
import { spacing } from '@/constants/theme';
import { usePostClaims } from '@/lib/claim-list';
import { markClaim } from '@/lib/claims';
import { usePost, useSecretSign } from '@/lib/posts';
import { useSession } from '@/lib/session';

/** CON-06: reclamos que recibió quien cuida a una mascota encontrada. */
export default function ReclamosScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  const { data: claims, failed: claimsFailed } = usePostClaims(id);
  const { data: secretSign } = useSecretSign(id);
  const focused = useIsFocused();

  const unopened = claims?.filter(({ openedAt }) => !openedAt) ?? [];
  const unopenedIds = unopened.map((claim) => claim.id).join();
  useEffect(() => {
    if (focused) unopened.forEach((claim) => markClaim(claim, 'openedAt'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Solo cuando llega otro sin abrir.
  }, [focused, unopenedIds]);

  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  const params = { id };
  if (post.ownerId !== uid) return <Redirect href={{ pathname: '/publicacion/[id]', params }} />;

  const active = post.status === 'encontrada';
  return (
    <AccountScreen
      title="Dicen que es suya"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/avisos')) }}
      footer={
        active && claims?.some(({ answer }) => answer === 'aceptado') ? (
          <Button
            label="Ya está con su familia"
            variant="urgente"
            onPress={() => router.push({ pathname: '/publicacion/[id]/cerrar', params })}
          />
        ) : null
      }>
      {!claims ? (
        <LoadState failed={claimsFailed} />
      ) : claims.length > 0 ? (
        <View style={styles.list}>
          {claims.map((claim, index) => (
            <ClaimCard
              key={claim.id}
              claim={claim}
              secretSign={secretSign ?? ''}
              active={active}
              order={index}
            />
          ))}
        </View>
      ) : (
        <Hero icon="escudo" title="Todavía nadie la reclama">
          Cuando alguien diga que es suya, verás su respuesta junto a tu seña secreta para
          compararlas.
        </Hero>
      )}
    </AccountScreen>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.sm } });
