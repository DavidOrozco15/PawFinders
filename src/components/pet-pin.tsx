import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Photo } from '@/components/photo';
import { colors, fonts } from '@/constants/theme';
import type { Post } from '@/lib/posts';

/** El marcador elegido se ve más grande. La punta queda abajo, en el centro. */
export const getPinSize = (selected: boolean) =>
  selected ? { width: 68, height: 83 } : { width: 54, height: 66 };

type PetPinProps = {
  post: Pick<Post, 'status' | 'photoPath' | 'name'>;
  selected: boolean;
  /** Ancho por fuera del mapa. En el mapa lo decide `selected`. */
  width?: number;
  onReady?: () => void;
};

/** MAP-03: amarillo si está perdida y verde si alguien la encontró. */
export function PetPin({
  post,
  selected,
  width = getPinSize(selected).width,
  onReady,
}: PetPinProps) {
  const height = Math.round((width * 66) / 54);
  const inset = width / 9;
  const size = width - inset * 2;
  return (
    // Android dibuja el marcador como una imagen de este tamaño: nada puede salirse.
    <View collapsable={false} style={{ width, height }}>
      <Svg width={width} height={height} viewBox="0 0 54 66" style={StyleSheet.absoluteFill}>
        <Path
          d="M27 1a26 26 0 0 0-18 44.500l15 18q3 3 6 0l15-18A26 26 0 0 0 27 1z"
          fill={post.status === 'encontrada' ? colors.verde : colors.amarillo}
          stroke={colors.tinta}
          strokeWidth={1.5}
        />
      </Svg>
      <Photo
        path={post.photoPath}
        label={post.name ? `Foto de ${post.name}` : 'Foto de la mascota'}
        icon="huella"
        iconSize={size * 0.6}
        onReady={onReady}
        style={{
          position: 'absolute',
          left: inset,
          top: inset,
          width: size,
          height: size,
          borderRadius: size / 2,
        }}
      />
    </View>
  );
}

export const CLUSTER_PIN_SIZE = 48;

/** Qué estados hay en un grupo: decide los colores de su borde. */
export const getClusterLook = (posts: Pick<Post, 'status'>[]) => {
  const found = posts.filter(({ status }) => status === 'encontrada').length;
  return found === 0 ? 'perdidas' : found === posts.length ? 'encontradas' : 'ambas';
};

/** MAP-09: cuántas mascotas hay en un punto. El borde es verde si hay encontradas. */
export function ClusterPin({ posts }: { posts: Pick<Post, 'status'>[] }) {
  const look = getClusterLook(posts);
  const lost = look === 'encontradas' ? colors.verde : colors.amarillo;
  const found = look === 'perdidas' ? colors.amarillo : colors.verde;
  return (
    <View collapsable={false} style={styles.cluster}>
      <Svg
        width={CLUSTER_PIN_SIZE}
        height={CLUSTER_PIN_SIZE}
        viewBox="0 0 48 48"
        style={StyleSheet.absoluteFill}>
        <Circle cx={24} cy={24} r={24} fill={colors.blanco} />
        <Path d="M24 2a22 22 0 0 0 0 44z" fill={lost} />
        <Path d="M24 2a22 22 0 0 1 0 44z" fill={found} />
        <Circle cx={24} cy={24} r={15} fill={colors.tinta} />
      </Svg>
      <Text style={styles.amount}>{posts.length}</Text>
    </View>
  );
}

export const USER_DOT_SIZE = 22;

/** Dónde está la persona. */
export function UserDot() {
  return <View collapsable={false} style={styles.user} />;
}

const styles = StyleSheet.create({
  cluster: {
    width: CLUSTER_PIN_SIZE,
    height: CLUSTER_PIN_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { fontFamily: fonts.titulo, fontSize: 18, color: colors.blanco },
  user: {
    width: USER_DOT_SIZE,
    height: USER_DOT_SIZE,
    borderRadius: USER_DOT_SIZE / 2,
    borderWidth: 3,
    borderColor: colors.blanco,
    backgroundColor: colors.verdeProfundo,
  },
});
