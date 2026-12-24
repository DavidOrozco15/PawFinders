import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { KmSlider } from '@/components/km-slider';
import { PostMissing } from '@/components/post-missing';
import { ReachMap } from '@/components/reach-map';
import { Tip } from '@/components/tip';
import { colors, fonts, radius } from '@/constants/theme';
import { changeReach, usePost, type Post } from '@/lib/posts';
import { useSession } from '@/lib/session';
import { useAction } from '@/lib/use-action';

/** BUS-04: hasta dónde se avisa que la mascota se perdió. */
export default function RadioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.ownerId !== uid || post.status !== 'perdida') {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <ReachForm post={post} />;
}

function ReachForm({ post }: { post: Post }) {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [km, setKm] = useState(post.alertKm);
  const close = () =>
    router.canGoBack()
      ? router.back()
      : router.replace({ pathname: '/publicacion/[id]/busqueda', params: { id: post.id } });
  return (
    <AccountScreen
      title="¿Hasta dónde avisamos?"
      back={{ onPress: close }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button
            label="Guardar zona"
            loading={busy}
            onPress={async () => {
              if (km === post.alertKm || (await run(() => changeReach(post.id, km)))) close();
            }}
          />
        </>
      }>
      <ReachMap post={post} km={km} style={styles.map} />
      <KmSlider label="Radio de avisos" value={km} onChange={setKm} onCommit={setKm} />
      <Tip icon="huella">
        Los perros asustados pueden ir lejos. Los gatos suelen esconderse cerca de casa.
      </Tip>
      <Text style={styles.text}>
        Avisamos una sola vez a cada persona que eligió enterarse de mascotas perdidas en esa zona.
        Si amplías el radio, avisamos solo a quienes aún no lo sabían.
      </Text>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  map: { height: 320, borderRadius: radius.bloque },
  text: { fontFamily: fonts.texto, fontSize: 16, lineHeight: 22, color: colors.tintaSuave },
});
