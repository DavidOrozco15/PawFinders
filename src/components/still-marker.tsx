import { useEffect, useState, type ReactNode } from 'react';
import { Marker } from 'react-native-maps';

import type { Coords } from '@/lib/location';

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
export function StillMarker({
  center,
  look,
  tip = false,
  zIndex,
  onPress,
  children,
}: StillMarkerProps) {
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
