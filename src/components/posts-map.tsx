import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';

import { ClusterPin, PetPin, UserDot } from '@/components/pet-pin';
import { mapStyle, offlineMapStyle } from '@/constants/map-style';
import { colors } from '@/constants/theme';
import type { Coords, Position } from '@/lib/location';
import { clusterPosts, type NearbyPost, type Region } from '@/lib/nearby';

export type PostsMapProps = {
  posts: NearbyPost[];
  /** Región que muestra al abrir. */
  initialRegion: Region;
  /** Lleva el mapa hasta una región cada vez que cambia. */
  target?: Region | null;
  position: Position | null;
  selectedId?: string | null;
  onSelect?: (post: NearbyPost) => void;
  onSelectCluster?: (posts: NearbyPost[]) => void;
  /** Toque en una parte vacía. */
  onPressEmpty?: () => void;
  /** La persona movió el mapa con el dedo. */
  onDrag?: () => void;
  /** Sin esto, el mapa no se mueve ni se toca. */
  interactive?: boolean;
  offline?: boolean;
  /** Espacio que tapan los botones, para que el logo de Google quede a la vista. */
  padding?: { top: number; right: number; bottom: number; left: number };
  label: string;
  style?: StyleProp<ViewStyle>;
};

/** MAP-01 a MAP-03 y MAP-09: mapa con los reportes. Expo Go trae la clave de Google Maps. */
export function PostsMap({
  posts,
  initialRegion,
  target,
  position,
  selectedId = null,
  onSelect,
  onSelectCluster,
  onPressEmpty,
  onDrag,
  interactive = false,
  offline = false,
  padding,
  label,
  style,
}: PostsMapProps) {
  const map = useRef<MapView>(null);
  const [firstRegion] = useState(initialRegion);
  const [ready, setReady] = useState(false);
  const [delta, setDelta] = useState(initialRegion.longitudeDelta);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (target && ready) map.current?.animateToRegion(target, 400);
  }, [target, ready]);

  const selected = posts.find(({ id }) => id === selectedId);
  const clusters =
    width === 0
      ? []
      : clusterPosts(
          posts.filter(({ id }) => id !== selectedId),
          delta,
          width,
        );

  return (
    <View
      pointerEvents={interactive ? 'auto' : 'none'}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={[styles.frame, style]}>
      <MapView
        ref={map}
        accessibilityLabel={label}
        style={StyleSheet.absoluteFill}
        initialRegion={firstRegion}
        customMapStyle={offline ? offlineMapStyle : mapStyle}
        mapPadding={padding}
        onMapReady={() => setReady(true)}
        onRegionChangeComplete={({ longitudeDelta }, details) => {
          setDelta(longitudeDelta);
          if (details.isGesture) onDrag?.();
        }}
        onPress={({ nativeEvent }) => {
          // En iOS, tocar un marcador también avisa aquí.
          if (nativeEvent.action !== 'marker-press') onPressEmpty?.();
        }}
        moveOnMarkerPress={false}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}>
        {position ? (
          <>
            <Circle
              center={position.coords}
              radius={position.accuracy}
              strokeColor="rgba(14,107,100,0.5)"
              strokeWidth={1}
              fillColor="rgba(14,107,100,0.16)"
            />
            <StillMarker key="persona" center={position.coords} look="persona" zIndex={0}>
              {() => <UserDot />}
            </StillMarker>
          </>
        ) : null}
        {clusters.map(({ id, center, posts: members }) =>
          members.length === 1 ? (
            <PostMarker key={id} post={members[0]} selected={false} onSelect={onSelect} />
          ) : (
            <StillMarker
              key={id}
              center={center}
              look={String(members.length)}
              zIndex={2}
              onPress={() => onSelectCluster?.(members)}>
              {() => <ClusterPin amount={members.length} />}
            </StillMarker>
          ),
        )}
        {selected ? (
          <PostMarker key={`elegido-${selected.id}`} post={selected} selected onSelect={onSelect} />
        ) : null}
      </MapView>
    </View>
  );
}

type PostMarkerProps = {
  post: NearbyPost;
  selected: boolean;
  onSelect?: (post: NearbyPost) => void;
};

function PostMarker({ post, selected, onSelect }: PostMarkerProps) {
  return (
    <StillMarker
      center={post.location}
      look={`${post.status} ${post.photoPath}`}
      tip
      zIndex={selected ? 3 : 1}
      onPress={() => onSelect?.(post)}>
      {(onReady) => <PetPin post={post} selected={selected} onReady={onReady} />}
    </StillMarker>
  );
}

type StillMarkerProps = {
  center: Coords;
  /** Cambia cuando el marcador se ve distinto. */
  look: string;
  /** La punta, y no el centro, señala el lugar. */
  tip?: boolean;
  zIndex: number;
  onPress?: () => void;
  children: (onReady: () => void) => ReactNode;
};

/** Lo que tarda Android en dibujar un marcador después de un cambio. */
const DRAW_TIME = 800;

/**
 * Android copia cada marcador como una imagen y, mientras `tracksViewChanges` esté activo, repite
 * la copia muchas veces por segundo. Aquí solo se activa mientras el marcador cambia.
 */
function StillMarker({ center, look, tip = false, zIndex, onPress, children }: StillMarkerProps) {
  const [photoReady, setPhotoReady] = useState(false);
  const [drawn, setDrawn] = useState<string | null>(null);
  const current = `${look} ${photoReady}`;

  useEffect(() => {
    const timer = setTimeout(() => setDrawn(current), DRAW_TIME);
    return () => clearTimeout(timer);
  }, [current]);

  return (
    <Marker
      coordinate={center}
      anchor={tip ? { x: 0.5, y: 1 } : { x: 0.5, y: 0.5 }}
      zIndex={zIndex}
      tracksViewChanges={drawn !== current}
      stopPropagation
      onPress={onPress}>
      {children(() => setPhotoReady(true))}
    </Marker>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.turquesaClaro },
});
