import { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Photo } from '@/components/photo';
import { colors, fonts, spacing } from '@/constants/theme';
import { describePhoto } from '@/lib/photo-list';

type PhotoPagesProps = {
  paths: string[];
  /** Empieza por "Foto". */
  label: string;
  initial?: number;
  fit?: 'cover' | 'contain';
  iconSize?: number;
  onPress?: (index: number) => void;
  counterStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
};

/** Fotos que se pasan con el dedo, con un contador si hay varias. */
export function PhotoPages({
  paths,
  label,
  initial = 0,
  fit,
  iconSize,
  onPress,
  counterStyle,
  style,
}: PhotoPagesProps) {
  const list = useRef<ScrollViewInstance>(null);
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: 0 });
  const [current, setCurrent] = useState(initial);
  const total = paths.length;
  // Si el dueño quita fotos con la pantalla abierta, el contador no se pasa.
  const shown = Math.min(current, total - 1);

  const renderPhoto = (path: string | null, index: number) => {
    const photo = (
      <Photo
        path={path}
        label={describePhoto(label, index, total)}
        icon="huella"
        iconSize={iconSize}
        fit={fit}
        style={[styles.photo, fit === 'contain' && styles.dark]}
      />
    );
    return onPress && path ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${describePhoto(label, index, total)}. Verla en grande`}
        onPress={() => onPress(index)}
        style={styles.photo}>
        {photo}
      </Pressable>
    ) : (
      photo
    );
  };

  if (total < 2)
    return <View style={[styles.frame, style]}>{renderPhoto(paths[0] ?? null, 0)}</View>;
  return (
    <View
      style={[styles.frame, style]}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }>
      <ScrollView
        ref={list}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        // Al abrir o si cambia el ancho, deja a la vista la foto que toca.
        onContentSizeChange={() =>
          list.current?.scrollTo({ x: shown * size.width, animated: false })
        }
        scrollEventThrottle={16}
        onScroll={({ nativeEvent: { contentOffset } }) => {
          const index = Math.round(contentOffset.x / size.width);
          setCurrent(Math.max(0, Math.min(index, total - 1)));
        }}>
        {paths.map((path, index) => (
          <View key={path} style={{ width: size.width, height: size.height || '100%' }}>
            {renderPhoto(path, index)}
          </View>
        ))}
      </ScrollView>
      <Text style={[styles.counter, counterStyle]}>
        {shown + 1} de {total}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  photo: { flex: 1 },
  dark: { backgroundColor: colors.tinta },
  counter: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: colors.blanco,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    color: colors.tinta,
  },
});
