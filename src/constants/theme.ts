/** Colores, letras y medidas de las pantallas aprobadas ("Marca PawFinders"). */
export const colors = {
  verde: '#19887F',
  verdeProfundo: '#0E6B64',
  turquesa: '#28C4C0',
  turquesaClaro: '#CFF1EF',
  hueso: '#F1EDE2',
  borde: '#D9D3C3',
  amarillo: '#F2BB16',
  amarilloClaro: '#FCE9AE',
  tinta: '#12302E',
  tintaSuave: '#4A605D',
  blanco: '#FFFFFF',
  error: '#A8261D',
  errorClaro: '#F9DEDA',
  errorOscuro: '#7E1A13',
  bordeCampo: '#7C8F8C',
  textoGuia: '#5A6F6C',
} as const;

/** En Android cada grosor es una fuente aparte: usa estas familias en vez de `fontWeight`. */
export const fonts = {
  titulo: 'Fredoka_600SemiBold',
  texto: 'Nunito_500Medium',
  textoSemi: 'Nunito_600SemiBold',
  textoFuerte: 'Nunito_800ExtraBold',
} as const;

export const spacing = { xs: 6, sm: 12, md: 16, lg: 24 } as const;

export const radius = { boton: 18, bloque: 28 } as const;
