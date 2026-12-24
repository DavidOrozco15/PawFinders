import Svg, { Ellipse, G, Path } from 'react-native-svg';

import { colors } from '@/constants/theme';

type LogoProps = { height?: number; color?: string };

/** Huella cuya almohadilla es un marcador de mapa. */
export function Logo({ height = 40, color = colors.verde }: LogoProps) {
  return (
    <Svg
      accessibilityLabel="Logo de PawFinders"
      width={(height * 430) / 496}
      height={height}
      viewBox="40 44 430 496"
      fill={color}>
      <Path
        fillRule="evenodd"
        d="M260 215a138 138 0 0 0-98 235l84 78q14 10 28 0l84-78a138 138 0 0 0-98-235zM260 277a75 75 0 1 1 0 150a75 75 0 1 1 0-150z"
      />
      <G transform="rotate(-22 91 229)">
        <Ellipse cx="91" cy="229" rx="38" ry="54" />
      </G>
      <G transform="rotate(-10 174 127)">
        <Ellipse cx="174" cy="127" rx="43" ry="60" />
      </G>
      <G transform="rotate(6 302 114)">
        <Ellipse cx="302" cy="114" rx="43" ry="61" />
      </G>
      <G transform="rotate(14 408 187)">
        <Ellipse cx="408" cy="187" rx="42" ry="58" />
      </G>
    </Svg>
  );
}
