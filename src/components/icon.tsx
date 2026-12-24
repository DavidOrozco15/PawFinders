import Svg, { Path } from 'react-native-svg';

import { colors } from '@/constants/theme';

const paths = {
  inicio: 'M4 11l8-7 8 7v9h-5.5v-5.5h-5V20H4z',
  mapa: 'M4 6.5l5-2.5 6 2.5 5-2.5v13.5l-5 2.5-6-2.5-5 2.5zM9 4v13.5M15 6.5V20',
  avisos: 'M6 17V11a6 6 0 0112 0v6l1.5 1.5h-15zM10 21h4',
  perfil: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5',
  alerta: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  ojo: 'M2.5 12S6 6 12 6s9.5 6 9.5 6S18 18 12 18s-9.5-6-9.5-6zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  ayuda: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  huella:
    'M12 12c-3 0-5.5 2.700-5.500 5.200 0 1.800 1.500 2.800 3 2.800 1 0 1.500-.5 2.500-.5s1.500.5 2.500.5c1.500 0 3-1 3-2.800C17.500 14.700 15 12 12 12zM5 9.500v1M9 5v1.500M15 5v1.500M19 9.500v1',
  flecha: 'M9 5l7 7-7 7',
} as const;

export type IconName = keyof typeof paths;

type IconProps = { name: IconName; size?: number; color?: string };

export function Icon({ name, size = 24, color = colors.tinta }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round">
      <Path d={paths[name]} />
    </Svg>
  );
}
