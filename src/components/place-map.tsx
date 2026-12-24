import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView from 'react-native-maps';

import { MapPin } from '@/components/map-pin';
import { colors } from '@/constants/theme';
import type { Coords } from '@/lib/location';

export type PlaceMapProps = {
  /** Lugar que muestra al abrir. */
  initial: Coords;
  /** Muestra unas cuadras en lugar de toda la ciudad. */
  close: boolean;
  /** Lleva el mapa hasta un lugar cada vez que cambia. */
  target?: Coords | null;
  /** Avisa el punto bajo el marcador. Sin esta función, el mapa no se mueve. */
  onMove?: (coords: Coords) => void;
  label: string;
  /** Marcador verde, de una mascota encontrada. */
  found?: boolean;
  style?: StyleProp<ViewStyle>;
};

const CITY = 0.06;
const BLOCKS = 0.006;

const getRegion = (coords: Coords, close: boolean) => {
  const delta = close ? BLOCKS : CITY;
  return { ...coords, latitudeDelta: delta, longitudeDelta: delta };
};

/** Mapa con el marcador fijo en el centro. Expo Go trae la clave de Google Maps. */
export function PlaceMap({ initial, close, target, onMove, label, found, style }: PlaceMapProps) {
  const map = useRef<MapView>(null);
  const [initialRegion] = useState(() => getRegion(initial, close));

  useEffect(() => {
    if (target) map.current?.animateToRegion(getRegion(target, true));
  }, [target]);

  return (
    <View style={[styles.frame, style]}>
      <MapView
        ref={map}
        accessibilityLabel={label}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        onRegionChangeComplete={({ latitude, longitude }) => onMove?.({ latitude, longitude })}
        scrollEnabled={Boolean(onMove)}
        zoomEnabled={Boolean(onMove)}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
      />
      <MapPin found={found} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.turquesaClaro },
});
