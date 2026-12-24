import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { HouseLogo } from '@/components/house-logo';
import { Icon } from '@/components/icon';
import { colors, fonts, spacing } from '@/constants/theme';

const golden = require('../../assets/images/bienvenida/perra-dorada.jpg');
const gray = require('../../assets/images/bienvenida/gata-gris.jpg');
const orange = require('../../assets/images/bienvenida/gato-naranja.jpg');

/** Lado del dibujo de cada diapositiva. */
export const ART_SIZE = 300;

type PinProps = { photo: ImageSourcePropType; size: number; color: string };

/** Marcador del mapa con la foto de una mascota. */
function Pin({ photo, size, color }: PinProps) {
  const inset = size / 10;
  const side = size - inset * 2;
  return (
    <View style={{ width: size, height: (size * 66) / 54 }}>
      <Svg width="100%" height="100%" viewBox="0 0 54 66" style={StyleSheet.absoluteFill}>
        <Path d="M27 1a26 26 0 0 0-18 44.500l15 18q3 3 6 0l15-18A26 26 0 0 0 27 1z" fill={color} />
      </Svg>
      <Image
        source={photo}
        style={{ margin: inset, width: side, height: side, borderRadius: side / 2 }}
      />
    </View>
  );
}

/** Tres mascotas en el mapa de la ciudad. */
export function CommunityArt() {
  return (
    <View style={styles.art}>
      <Svg width={ART_SIZE} height={ART_SIZE} viewBox="0 0 300 300" style={StyleSheet.absoluteFill}>
        <Circle cx={150} cy={160} r={140} fill={colors.blanco} opacity={0.12} />
        <Circle cx={150} cy={160} r={96} fill={colors.blanco} opacity={0.14} />
      </Svg>
      <View style={styles.leftPin}>
        <Pin photo={gray} size={78} color={colors.turquesaClaro} />
      </View>
      <View style={styles.rightPin}>
        <Pin photo={orange} size={78} color={colors.turquesaClaro} />
      </View>
      <Pin photo={golden} size={158} color={colors.amarillo} />
    </View>
  );
}

/** Cartel de una mascota perdida. */
export function PosterArt() {
  return (
    <View style={styles.art}>
      <View style={styles.poster}>
        <Text style={styles.posterTitle}>SE BUSCA</Text>
        <Image source={golden} style={styles.posterPhoto} />
        <Text style={styles.posterName}>Canela</Text>
        <View style={styles.posterPlace}>
          <Icon name="marcador" size={18} color={colors.tintaSuave} />
          <Text style={styles.posterText}>Cerca del parque</Text>
        </View>
      </View>
      <View style={[styles.chip, styles.cameraChip]}>
        <Icon name="camara" size={30} />
      </View>
      <View style={[styles.chip, styles.shareChip]}>
        <Icon name="compartir" size={30} />
      </View>
    </View>
  );
}

/** Pistas que llevan hasta la mascota. */
export function TrailArt() {
  return (
    <View style={styles.art}>
      <View style={styles.map}>
        <Svg width="100%" height="100%" viewBox="0 0 270 220">
          <Path
            d="M0 60H270M0 150H270M70 0V220M190 0V220"
            stroke={colors.blanco}
            strokeWidth={12}
          />
          <Path
            d="M36 188C70 190 74 152 112 150S150 118 188 112"
            fill="none"
            stroke={colors.verdeProfundo}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray="2 12"
          />
          <Circle cx={36} cy={188} r={11} fill={colors.verdeProfundo} />
          <Circle cx={112} cy={150} r={11} fill={colors.verdeProfundo} />
        </Svg>
      </View>
      <View style={styles.trailPin}>
        <Pin photo={orange} size={92} color={colors.amarillo} />
      </View>
      <View style={styles.bubble}>
        <Icon name="ojo" size={22} />
        <Text style={styles.bubbleText}>¡La vi aquí!</Text>
      </View>
    </View>
  );
}

/** El teléfono de la persona, tapado y con candado. */
export function PrivacyArt() {
  return (
    <View style={styles.art}>
      <View style={styles.house}>
        <HouseLogo background={colors.blanco} height={130} />
      </View>
      <View style={styles.phone}>
        <View style={styles.lock}>
          <Icon name="candado" size={24} />
        </View>
        <View>
          <Text style={styles.phoneLabel}>Tu teléfono</Text>
          <Text style={styles.phoneNumber}>••• ••• ••••</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { width: ART_SIZE, height: ART_SIZE, alignItems: 'center', justifyContent: 'center' },
  leftPin: { position: 'absolute', left: 4, top: 22 },
  rightPin: { position: 'absolute', right: 4, bottom: 26 },
  poster: {
    width: 196,
    padding: spacing.sm,
    borderRadius: 24,
    backgroundColor: colors.blanco,
    transform: [{ rotate: '-5deg' }],
  },
  posterTitle: {
    paddingBottom: 8,
    fontFamily: fonts.titulo,
    fontSize: 25,
    lineHeight: 30,
    textAlign: 'center',
    color: colors.error,
  },
  posterPhoto: { width: 172, height: 134, borderRadius: 16 },
  posterName: {
    paddingTop: 8,
    fontFamily: fonts.titulo,
    fontSize: 23,
    lineHeight: 28,
    color: colors.tinta,
  },
  posterPlace: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  posterText: { fontFamily: fonts.textoSemi, fontSize: 14, color: colors.tintaSuave },
  chip: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraChip: { left: 12, top: 40, backgroundColor: colors.turquesa },
  shareChip: { right: 12, bottom: 34, backgroundColor: colors.turquesaClaro },
  map: {
    width: 270,
    height: 220,
    overflow: 'hidden',
    borderRadius: 32,
    backgroundColor: colors.turquesaClaro,
  },
  // La punta queda al final del recorrido.
  trailPin: { position: 'absolute', left: 157, top: 40 },
  bubble: {
    position: 'absolute',
    left: 0,
    top: 66,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: colors.blanco,
  },
  bubbleText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  house: {
    width: 216,
    height: 216,
    marginBottom: 44,
    borderRadius: 108,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phone: {
    position: 'absolute',
    bottom: 14,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 26,
    backgroundColor: colors.turquesaClaro,
  },
  lock: {
    width: 48,
    height: 48,
    borderRadius: 17,
    backgroundColor: colors.amarillo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneLabel: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  phoneNumber: { fontFamily: fonts.titulo, fontSize: 20, lineHeight: 24, color: colors.tinta },
});
