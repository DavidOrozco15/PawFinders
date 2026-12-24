import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  CLUSTER_PIN_SIZE,
  ClusterPin,
  getPinSize,
  PetPin,
  USER_DOT_SIZE,
  UserDot,
} from '@/components/pet-pin';
import type { PostsMapProps } from '@/components/posts-map';
import { StreetGrid } from '@/components/street-grid.web';
import { colors, fonts } from '@/constants/theme';
import type { Coords } from '@/lib/location';
import { clusterPosts, type NearbyPost } from '@/lib/nearby';

/** Un toque mueve el dedo unos pocos píxeles. */
const TAP = 6;

/** En el navegador, que sirve para probar con otra cuenta, los marcadores van sobre una cuadrícula. */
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
  label,
  style,
}: PostsMapProps) {
  const [region, setRegion] = useState(target ?? initialRegion);
  const [lastTarget, setLastTarget] = useState(target);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  if (target && target !== lastTarget) {
    setLastTarget(target);
    setRegion(target);
  }

  const { width, height } = size;
  const perPixel = width
    ? Math.max(region.longitudeDelta / width, region.latitudeDelta / height)
    : 1;
  const toPoint = ({ latitude, longitude }: Coords) => ({
    x: width / 2 + (longitude - region.longitude) / perPixel,
    y: height / 2 - (latitude - region.latitude) / perPixel,
  });
  const selected = posts.find(({ id }) => id === selectedId);
  const clusters = width
    ? clusterPosts(
        posts.filter(({ id }) => id !== selectedId),
        perPixel * width,
        width,
      )
    : [];

  const renderPost = (post: NearbyPost, isSelected: boolean) => {
    const pin = getPinSize(isSelected);
    return (
      <Pin
        key={post.id}
        label={`Ver a ${post.name || (post.status === 'encontrada' ? 'una mascota encontrada' : 'una mascota sin nombre')} en el mapa`}
        point={toPoint(post.location)}
        offset={{ x: pin.width / 2, y: pin.height }}
        onPress={() => onSelect?.(post)}>
        <PetPin post={post} selected={isSelected} />
      </Pin>
    );
  };

  return (
    <View
      accessibilityLabel={label}
      pointerEvents={interactive ? 'auto' : 'none'}
      style={[styles.frame, style, offline && styles.offline]}
      onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent }) => {
        drag.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, moved: 0 };
      }}
      onResponderMove={({ nativeEvent }) => {
        const from = drag.current;
        if (!from) return;
        const [x, y] = [nativeEvent.pageX - from.x, nativeEvent.pageY - from.y];
        drag.current = {
          x: nativeEvent.pageX,
          y: nativeEvent.pageY,
          moved: from.moved + Math.hypot(x, y),
        };
        setRegion((current) => ({
          ...current,
          latitude: current.latitude + y * perPixel,
          longitude: current.longitude - x * perPixel,
        }));
      }}
      onResponderRelease={() => {
        if ((drag.current?.moved ?? 0) < TAP) onPressEmpty?.();
        else onDrag?.();
        drag.current = null;
      }}>
      <StreetGrid center={region} perPixel={perPixel} />
      <Text style={styles.note}>El mapa real se ve en el teléfono</Text>
      {position ? (
        <Pin
          point={toPoint(position.coords)}
          offset={{ x: USER_DOT_SIZE / 2, y: USER_DOT_SIZE / 2 }}>
          <UserDot />
        </Pin>
      ) : null}
      {clusters.map(({ id, center, posts: members }) =>
        members.length === 1 ? (
          renderPost(members[0], false)
        ) : (
          <Pin
            key={id}
            label={`Ver ${members.length} mascotas juntas`}
            point={toPoint(center)}
            offset={{ x: CLUSTER_PIN_SIZE / 2, y: CLUSTER_PIN_SIZE / 2 }}
            onPress={() => onSelectCluster?.(members)}>
            <ClusterPin posts={members} />
          </Pin>
        ),
      )}
      {selected ? renderPost(selected, true) : null}
    </View>
  );
}

type Point = { x: number; y: number };

type PinProps = {
  label?: string;
  point: Point;
  /** Parte del marcador que señala el lugar. */
  offset: Point;
  onPress?: () => void;
  children: ReactNode;
};

function Pin({ label, point, offset, onPress, children }: PinProps) {
  const place = { left: point.x - offset.x, top: point.y - offset.y };
  if (!label) return <View style={[styles.pin, place]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.pin, place]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.borde },
  offline: { filter: [{ grayscale: 1 }] },
  pin: { position: 'absolute' },
  note: {
    position: 'absolute',
    left: 12,
    top: '45%',
    maxWidth: 130,
    fontFamily: fonts.textoSemi,
    fontSize: 13,
    color: colors.tintaSuave,
  },
});
