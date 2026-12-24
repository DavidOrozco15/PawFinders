import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

import { getPinSize, PetPin } from '@/components/pet-pin';
import { StreetGrid } from '@/components/street-grid.web';
import { TRAIL_DOT_SIZE, TrailDot } from '@/components/trail-dot';
import type { TrailMapProps } from '@/components/trail-map';
import { colors, fonts } from '@/constants/theme';
import type { Coords } from '@/lib/location';
import { getRegion, getRegionAround } from '@/lib/nearby';

/** Igual que `POINT_KM` en el teléfono. */
const POINT_KM = 0.3;

/** En el navegador, el recorrido va sobre una cuadrícula que no se arrastra. */
export function TrailMap({ post, trail, target, padding, label, style }: TrailMapProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const width = size.width;
  const height = size.height - (padding?.top ?? 0) - (padding?.bottom ?? 0);
  const region = target
    ? getRegion(target, POINT_KM)
    : getRegionAround(trail.map(({ location }) => location));
  const perPixel = width
    ? Math.max(region.longitudeDelta / width, region.latitudeDelta / height)
    : 1;
  const toPoint = ({ latitude, longitude }: Coords) => ({
    x: width / 2 + (longitude - region.longitude) / perPixel,
    y: (padding?.top ?? 0) + height / 2 - (latitude - region.latitude) / perPixel,
  });
  const points = trail.map((point) => ({ ...point, ...toPoint(point.location) }));
  const last = points.at(-1);
  const pin = getPinSize(false);

  return (
    <View
      accessibilityLabel={label}
      pointerEvents="none"
      onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
      style={[styles.frame, style]}>
      <StreetGrid center={region} perPixel={perPixel} />
      <Text style={styles.note}>El mapa real se ve en el teléfono</Text>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Polyline
          points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill="none"
          stroke={colors.tinta}
          strokeWidth={4}
          strokeDasharray="2 9"
          strokeLinecap="round"
        />
      </Svg>
      {points.slice(0, -1).map(({ id, kind, x, y }) => (
        <View
          key={id}
          style={[styles.point, { left: x - TRAIL_DOT_SIZE / 2, top: y - TRAIL_DOT_SIZE / 2 }]}>
          <TrailDot kind={kind} />
        </View>
      ))}
      {last ? (
        <View style={[styles.point, { left: last.x - pin.width / 2, top: last.y - pin.height }]}>
          <PetPin post={post} selected={false} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.borde },
  point: { position: 'absolute' },
  note: {
    position: 'absolute',
    right: 12,
    top: 12,
    maxWidth: 130,
    fontFamily: fonts.textoSemi,
    fontSize: 13,
    textAlign: 'right',
    color: colors.tintaSuave,
  },
});
