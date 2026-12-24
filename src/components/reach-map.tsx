import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Circle } from 'react-native-maps';

import { PetPin } from '@/components/pet-pin';
import { StillMarker } from '@/components/still-marker';
import { mapStyle } from '@/constants/map-style';
import { colors } from '@/constants/theme';
import { getRegion } from '@/lib/nearby';
import type { Post } from '@/lib/posts';

export type ReachMapProps = {
  post: Pick<Post, 'status' | 'photoPath' | 'name' | 'location'>;
  km: number;
  style?: StyleProp<ViewStyle>;
};

/** BUS-04: círculo de avisos alrededor del lugar donde se perdió. */
export function ReachMap({ post, km, style }: ReachMapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [firstRegion] = useState(() => getRegion(post.location, km));
  const { latitude, longitude } = post.location;
  useEffect(() => {
    if (ready) map.current?.animateToRegion(getRegion({ latitude, longitude }, km), 250);
  }, [ready, latitude, longitude, km]);
  return (
    <View pointerEvents="none" style={[styles.frame, style]}>
      <MapView
        ref={map}
        accessibilityLabel="Mapa con la zona de avisos"
        style={StyleSheet.absoluteFill}
        initialRegion={firstRegion}
        customMapStyle={mapStyle}
        onMapReady={() => setReady(true)}
        toolbarEnabled={false}>
        <Circle
          center={post.location}
          radius={km * 1000}
          strokeColor={colors.verdeProfundo}
          strokeWidth={3}
          fillColor="rgba(40,196,192,0.25)"
        />
        <StillMarker center={post.location} look={post.photoPath} tip zIndex={2}>
          {(onReady) => <PetPin post={post} selected={false} onReady={onReady} />}
        </StillMarker>
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.turquesaClaro },
});
