import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '@/constants/theme';

const WIDTH = 44;
const HEIGHT = 56;

/** Marcador fijo en el centro del mapa: la punta señala el lugar exacto. */
export function MapPin({ found = false }: { found?: boolean }) {
  return (
    <View pointerEvents="none" style={styles.layer}>
      <Svg width={WIDTH} height={HEIGHT} viewBox="3 1 46 60">
        <Path
          d="M26 61C10 42 3 34 3 24A23 23 0 0149 24C49 34 42 42 26 61Z"
          fill={found ? colors.verde : colors.amarillo}
          stroke={colors.tinta}
          strokeWidth={1.5}
        />
        <Circle cx={26} cy={24} r={9} fill={colors.tinta} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: HEIGHT,
  },
});
