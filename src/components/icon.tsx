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
  volver: 'M19 12H5M11 6l-6 6 6 6',
  listo: 'M5 12.5l4.5 4.5L19 7.5',
  equis: 'M6 6l12 12M18 6L6 18',
  candado: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  correo: 'M4 6h16v12H4zM4 7l8 6 8-6',
  enviado: 'M4 12l16-7-6 15-3-6z',
  telefono:
    'M6 3.5l3.5 1 1 4-2 2c1 2.4 2.6 4 5 5l2-2 4 1 1 3.5c-.6 2-2 2.5-3.5 2.5C10 19.5 4 13 3.5 7 3.5 5.5 4.2 4 6 3.5z',
  prohibido: 'M12 21a9 9 0 100-18 9 9 0 000 18zM6 6l12 12',
  bandera: 'M6 21V4h11l-2 4 2 4H6',
  camara:
    'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.500 3.500 0 100-7 3.500 3.500 0 000 7z',
  galeria: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17',
  editar: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  mas: 'M12 5v14M5 12h14',
  escudo: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  marcador:
    'M12 21s7-6.200 7-11.500A7 7 0 005 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  borrar: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  corazon: 'M12 20S4 15 4 9.500A4.500 4.500 0 0112 7a4.500 4.500 0 018 2.500C20 15 12 20 12 20z',
  reloj: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3.500 2',
  ubicacion: 'M12 18a6 6 0 100-12 6 6 0 000 12zM12 3v3M12 18v3M3 12h3M18 12h3',
  buscar: 'M11 17a6 6 0 100-12 6 6 0 000 12zM15.500 15.500L20 20',
  filtros:
    'M4 7h10M18 7h2M4 17h2M10 17h10M16 7m-2 0a2 2 0 104 0 2 2 0 10-4 0M8 17m-2 0a2 2 0 104 0 2 2 0 10-4 0',
  lista: 'M9 6h11M9 12h11M9 18h11M4.500 6v.01M4.500 12v.01M4.500 18v.01',
  cartel: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  sinRed: 'M3 9.500c5-4.500 13-4.500 18 0M6.500 13c3-2.700 8-2.700 11 0M12 17.500v.01M4 4l16 16',
  compartir:
    'M7 12l10-5M7 12l10 5M7 12m-2.500 0a2.500 2.500 0 105 0 2.500 2.500 0 10-5 0M17 6.500m-2 0a2 2 0 104 0 2 2 0 10-4 0M17 17.500m-2 0a2 2 0 104 0 2 2 0 10-4 0',
  mensaje: 'M4 5h16v11H11l-4.500 4V16H4z',
  devolver: 'M9 7L4 12l5 5M4 12h10a5 5 0 015 5',
  ajustes:
    'M12 15a3 3 0 100-6 3 3 0 000 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200',
  pregunta:
    'M12 21a9 9 0 100-18 9 9 0 000 18zM9.500 9.500a2.500 2.500 0 115 0c0 1.800-2.500 2-2.500 4M12 17v.01',
  anuncio: 'M4 10v4h3l9 4.500V5.500L7 10zM8 14l1.500 5H12l-1-4M19 9.500a3.500 3.500 0 010 5',
  calendario: 'M4 6h16v14H4zM4 10.500h16M8.500 3.500V8M15.500 3.500V8',
  salir: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
} as const;

export type IconName = keyof typeof paths;

type IconProps = { name: IconName; size?: number; color?: string; strokeWidth?: number };

export function Icon({ name, size = 24, color = colors.tinta, strokeWidth = 2 }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round">
      <Path d={paths[name]} />
    </Svg>
  );
}
