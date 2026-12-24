import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Polyline } from 'react-native-maps';

import { PetPin } from '@/components/pet-pin';
import { StillMarker } from '@/components/still-marker';
import { TrailDot } from '@/components/trail-dot';
import { mapStyle } from '@/constants/map-style';
import { colors } from '@/constants/theme';
import type { Coords } from '@/lib/location';
import { getRegion, getRegionAround } from '@/lib/nearby';
import type { Post } from '@/lib/posts';
import type { TrailPoint } from '@/lib/trail';

export type TrailMapProps = {
  post: Pick<Post, 'status' | 'photoPath' | 'name'>;
  /** Del más viejo al más nuevo. El último lleva la foto. */
  trail: TrailPoint[];
  /** Lleva el mapa hasta un punto cada vez que cambia. */
  target?: Coords | null;
  /** Sin esto, el mapa no se mueve ni se toca. */
  interactive?: boolean;
  /** Espacio que tapan otros elementos. */
  padding?: { top: number; right: number; bottom: number; left: number };
  label: string;
  style?: StyleProp<ViewStyle>;
};

/** Kilómetros que se ven alrededor de un punto al tocarlo en la lista. */
export const POINT_KM = 0.3;

/** BUS-03: puntos del recorrido, unidos en orden. */
export function TrailMap({
  post,
  trail,
  target,
  interactive = false,
  padding,
  label,
  style,
}: TrailMapProps) {
  const map = useRef<MapView>(null);
  const [firstRegion] = useState(() => getRegionAround(trail.map(({ location }) => location)));
  const [ready, setReady] = useState(false);
  const places = trail.map(({ location }) => location);
  const latest = useRef(places);
  const key = trail.map(({ id }) => id).join();

  useEffect(() => {
    latest.current = places;
  });
  // Una pista nueva puede caer fuera de lo que se ve.
  useEffect(() => {
    if (ready) map.current?.animateToRegion(getRegionAround(latest.current), 400);
  }, [key, ready]);
  useEffect(() => {
    if (target && ready) map.current?.animateToRegion(getRegion(target, POINT_KM), 400);
  }, [target, ready]);

  const last = trail.at(-1);
  return (
    <View pointerEvents={interactive ? 'auto' : 'none'} style={[styles.frame, style]}>
      <MapView
        ref={map}
        accessibilityLabel={label}
        style={StyleSheet.absoluteFill}
        initialRegion={firstRegion}
        customMapStyle={mapStyle}
        mapPadding={padding}
        onMapReady={() => setReady(true)}
        moveOnMarkerPress={false}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}>
        <Polyline
          coordinates={places}
          strokeColor={colors.tinta}
          strokeWidth={4}
          lineDashPattern={[16, 14]}
        />
        {trail.slice(0, -1).map(({ id, kind, location }) => (
          <StillMarker key={id} center={location} look={kind} zIndex={1}>
            {() => <TrailDot kind={kind} />}
          </StillMarker>
        ))}
        {last ? (
          <StillMarker
            key={`ultimo-${last.id}`}
            center={last.location}
            look={post.photoPath}
            tip
            zIndex={2}>
            {(onReady) => <PetPin post={post} selected={false} onReady={onReady} />}
          </StillMarker>
        ) : null}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.turquesaClaro },
});
