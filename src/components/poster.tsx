import type { Ref } from 'react';
import { StyleSheet, Text, View, type HostInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { describePublicPost } from '../../functions/public-post.js';

import { Logo } from '@/components/logo';
import { Photo } from '@/components/photo';
import { colors, fonts, spacing } from '@/constants/theme';
import { getPostUrl } from '@/lib/post-url';
import type { Post } from '@/lib/posts';
import { getQrPath } from '@/lib/qr';

type PosterProps = { post: Post; onPhotoReady: () => void; ref: Ref<HostInstance> };

/** BUS-05: cartel que se envía como imagen. La hoja para imprimir está en `poster-html.ts`. */
export function Poster({ post, onPhotoReady, ref }: PosterProps) {
  const text = describePublicPost(post);
  const qr = getQrPath(getPostUrl(post.id));
  return (
    // Sin `collapsable`, Android puede quitar esta vista y no habría qué convertir en imagen.
    <View ref={ref} collapsable={false} style={styles.poster}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.headline, text.found && styles.found]}>
        {text.headline.toLocaleUpperCase('es')}
      </Text>
      <Photo
        path={post.photoPath}
        label={text.photoLabel}
        icon="huella"
        iconSize={96}
        onReady={onPhotoReady}
        style={styles.photo}
      />
      <View style={styles.body}>
        <View style={styles.texts}>
          <Text style={styles.name}>{text.title}</Text>
          <Text style={styles.line}>{text.pet}.</Text>
          <Text style={styles.line}>{text.when}.</Text>
          {text.area ? <Text style={styles.line}>Zona: {text.area}.</Text> : null}
          <Text style={[styles.line, styles.ask]}>{text.ask}</Text>
        </View>
        <Svg
          accessibilityLabel="Código QR que abre la publicación"
          width={112}
          height={112}
          viewBox={`0 0 ${qr.size} ${qr.size}`}>
          <Path d={qr.path} fill={colors.tinta} />
        </Svg>
      </View>
      <View style={styles.brand}>
        <Logo height={26} />
        <Text style={styles.brandText}>PawFinders</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { backgroundColor: colors.blanco, overflow: 'hidden' },
  headline: {
    padding: spacing.sm,
    backgroundColor: colors.amarillo,
    fontFamily: fonts.titulo,
    fontSize: 40,
    textAlign: 'center',
    color: colors.tinta,
  },
  found: { backgroundColor: colors.verdeProfundo, color: colors.blanco },
  photo: { height: 280 },
  body: { padding: spacing.md, gap: 14, flexDirection: 'row', alignItems: 'center' },
  texts: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.titulo, fontSize: 30, lineHeight: 33, color: colors.tinta },
  line: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tinta },
  ask: { color: colors.verdeProfundo },
  brand: {
    paddingHorizontal: spacing.md,
    paddingBottom: 14,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandText: { fontFamily: fonts.titulo, fontSize: 17, color: colors.verdeProfundo },
});
