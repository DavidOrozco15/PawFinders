import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { MapPin } from '@/components/map-pin';
import type { PlaceMapProps } from '@/components/place-map';
import { colors, fonts } from '@/constants/theme';

const DEGREES_PER_PIXEL = 0.006 / 360;
const BLOCK = 60;

/**
 * El mapa de Google solo existe en el teléfono. En el navegador, que sirve para probar con
 * otra cuenta, queda una cuadrícula que también se arrastra.
 */
export function PlaceMap({ initial, target, onMove, label, style }: PlaceMapProps) {
  const [center, setCenter] = useState(initial);
  const [lastTarget, setLastTarget] = useState(target);
  const drag = useRef<{ x: number; y: number } | null>(null);
  if (target && target !== lastTarget) {
    setLastTarget(target);
    setCenter(target);
  }
  useEffect(() => {
    if (target) onMove?.(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Solo cuando cambia el destino.
  }, [target]);

  return (
    <View
      accessibilityLabel={label}
      style={[styles.frame, style]}
      onStartShouldSetResponder={() => Boolean(onMove)}
      onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent }) => {
        drag.current = { x: nativeEvent.pageX, y: nativeEvent.pageY };
      }}
      onResponderMove={({ nativeEvent }) => {
        const from = drag.current;
        if (!from) return;
        drag.current = { x: nativeEvent.pageX, y: nativeEvent.pageY };
        setCenter(({ latitude, longitude }) => ({
          latitude: latitude + (nativeEvent.pageY - from.y) * DEGREES_PER_PIXEL,
          longitude: longitude - (nativeEvent.pageX - from.x) * DEGREES_PER_PIXEL,
        }));
      }}
      onResponderRelease={() => {
        drag.current = null;
        onMove?.(center);
      }}>
      <Svg width="100%" height="100%" pointerEvents="none">
        <Defs>
          <Pattern
            id="calles"
            x={(-center.longitude / DEGREES_PER_PIXEL) % BLOCK}
            y={(center.latitude / DEGREES_PER_PIXEL) % BLOCK}
            width={BLOCK}
            height={BLOCK}
            patternUnits="userSpaceOnUse">
            <Path d={`M0 0H${BLOCK}M0 0V${BLOCK}`} stroke={colors.blanco} strokeWidth={12} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#calles)" />
      </Svg>
      <Text style={styles.note}>El mapa real se ve en el teléfono</Text>
      <MapPin />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.borde },
  note: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    maxWidth: 130,
    fontFamily: fonts.textoSemi,
    fontSize: 13,
    color: colors.tintaSuave,
  },
});
