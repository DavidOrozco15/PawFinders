import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts } from '@/constants/theme';
import { getPhotoUrl } from '@/lib/photos';

type PhotoProps = {
  /** Ruta de la foto guardada. */
  path: string | null;
  /** Foto recién elegida, que todavía está en el teléfono. */
  uri?: string | null;
  label: string;
  style?: StyleProp<ViewStyle>;
  /** Lo que se ve sin foto: un ícono o la inicial de un nombre. */
  icon: IconName;
  initial?: string;
  iconSize?: number;
  /** `contain` muestra la foto entera, sin recortarla. */
  fit?: 'cover' | 'contain';
  /** Avisa cuando la foto ya se ve. */
  onReady?: () => void;
};

export function Photo({
  path,
  uri,
  label,
  style,
  icon,
  initial,
  iconSize = 40,
  fit = 'cover',
  onReady,
}: PhotoProps) {
  const [saved, setSaved] = useState<{ path: string; url: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!path || uri) return;
    let active = true;
    getPhotoUrl(path)
      .then((url) => active && setSaved({ path, url }))
      .catch(() => {
        // Sin conexión queda el ícono en lugar de la foto.
      });
    return () => {
      active = false;
    };
  }, [path, uri]);

  const source = uri ?? (saved && saved.path === path ? saved.url : null);
  return (
    <View style={[styles.frame, style]}>
      {source && source !== failed ? (
        <Image
          accessible
          accessibilityRole="image"
          accessibilityLabel={label}
          source={{ uri: source }}
          resizeMode={fit}
          // En Android, reduce la foto al tamaño en que se ve: ahorra memoria con muchas a la vez.
          resizeMethod="resize"
          fadeDuration={0}
          onLoad={onReady}
          onError={() => setFailed(source)}
          style={StyleSheet.absoluteFill}
        />
      ) : initial ? (
        <Text style={[styles.initial, { fontSize: iconSize }]}>{initial}</Text>
      ) : (
        <Icon name={icon} size={iconSize} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontFamily: fonts.titulo, color: colors.tinta },
});
