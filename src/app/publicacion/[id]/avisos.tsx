import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { EmptyCard } from '@/components/empty-card';
import { LoadState } from '@/components/load-state';
import { NoticeCard } from '@/components/notice-card';
import { PostMissing } from '@/components/post-missing';
import { spacing } from '@/constants/theme';
import { usePostNotices } from '@/lib/notice-list';
import { isProofUnread } from '@/lib/notice-text';
import { markNotice } from '@/lib/notices';
import { matchSex } from '@/lib/pet-text';
import { usePets } from '@/lib/pets';
import { usePost } from '@/lib/posts';
import { useSession } from '@/lib/session';

/** CON-04 y CON-05: avisos que recibió un reporte propio. */
export default function AvisosRecibidosScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  const { data: notices, failed: noticesFailed } = usePostNotices(id);
  const focused = useIsFocused();

  const unopened = notices?.filter(({ openedAt }) => !openedAt) ?? [];
  const unopenedIds = unopened.map((notice) => notice.id).join();
  useEffect(() => {
    if (focused) unopened.forEach((notice) => markNotice(notice, 'openedAt'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Solo cuando llega otro sin abrir.
  }, [focused, unopenedIds]);

  const answered = notices?.filter(isProofUnread) ?? [];
  const answeredIds = answered.map((notice) => notice.id).join();
  useEffect(() => {
    if (focused) answered.forEach((notice) => markNotice(notice, 'ownerSeenAt'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Solo cuando llega otra respuesta.
  }, [focused, answeredIds]);

  // La seña de la ficha sirve para pensar la pregunta y comparar la respuesta.
  const { data: pets } = usePets();
  const secretSign = pets?.find((pet) => pet.id === post?.petId)?.secretSign ?? '';

  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  const params = { id };
  if (post.ownerId !== uid) return <Redirect href={{ pathname: '/publicacion/[id]', params }} />;

  const name = post.name || 'tu mascota';
  const active = post.status === 'perdida';
  return (
    <AccountScreen
      title={`Avisos de ${name}`}
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/avisos')) }}
      footer={
        !active || !notices ? null : notices.length > 0 ? (
          <Button
            label={`Ya ${matchSex(post.sex, 'la')} encontré`}
            variant="urgente"
            onPress={() => router.push({ pathname: '/publicacion/[id]/cerrar', params })}
          />
        ) : (
          <Button
            label="Revisar el reporte"
            variant="suave"
            onPress={() => router.push({ pathname: '/publicacion/[id]/editar', params })}
          />
        )
      }>
      {!notices ? (
        <LoadState failed={noticesFailed} />
      ) : notices.length > 0 ? (
        <View style={styles.list}>
          {notices.map((notice, index) => (
            <NoticeCard
              key={notice.id}
              notice={notice}
              active={active}
              secretSign={secretSign}
              order={index}
            />
          ))}
        </View>
      ) : (
        <EmptyCard title="Todavía no hay avisos">
          Cuando alguien diga que tiene a {name}, lo verás aquí y en la pestaña Avisos.
        </EmptyCard>
      )}
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
