import { useId } from 'react';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { colors } from '@/constants/theme';
import type { Coords } from '@/lib/location';

const BLOCK = 60;

/** Calles de mentira que se mueven con el mapa: el de Google solo existe en el teléfono. */
export function StreetGrid({ center, perPixel }: { center: Coords; perPixel: number }) {
  // Puede haber dos mapas a la vez, en Inicio y en Mapa.
  const id = `calles${useId()}`;
  return (
    <Svg width="100%" height="100%" pointerEvents="none">
      <Defs>
        <Pattern
          id={id}
          x={(-center.longitude / perPixel) % BLOCK}
          y={(center.latitude / perPixel) % BLOCK}
          width={BLOCK}
          height={BLOCK}
          patternUnits="userSpaceOnUse">
          <Path d={`M0 0H${BLOCK}M0 0V${BLOCK}`} stroke={colors.blanco} strokeWidth={12} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
