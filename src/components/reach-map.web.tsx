import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { getPinSize, PetPin } from '@/components/pet-pin';
import type { ReachMapProps } from '@/components/reach-map';
import { StreetGrid } from '@/components/street-grid.web';
import { colors } from '@/constants/theme';
import { getRegion } from '@/lib/nearby';

/** En el navegador, el círculo va sobre una cuadrícula. */
export function ReachMap({ post, km, style }: ReachMapProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const region = getRegion(post.location, km);
  const side = Math.min(size.width, size.height);
  const perPixel = side ? region.latitudeDelta / side : 1;
  const diameter = side / 1.1;
  const pin = getPinSize(false);
  return (
    <View
      accessibilityLabel="Mapa con la zona de avisos"
      onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
      style={[styles.frame, style]}>
      <StreetGrid center={post.location} perPixel={perPixel} />
      <View
        style={[
          styles.circle,
          {
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            left: (size.width - diameter) / 2,
            top: (size.height - diameter) / 2,
          },
        ]}
      />
      <View
        style={{
          position: 'absolute',
          left: (size.width - pin.width) / 2,
          top: size.height / 2 - pin.height,
        }}>
        <PetPin post={post} selected={false} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.borde },
  circle: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: colors.verdeProfundo,
    backgroundColor: 'rgba(40,196,192,0.25)',
  },
});
