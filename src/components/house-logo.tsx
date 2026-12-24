import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Ellipse, G, Path } from 'react-native-svg';

import { colors } from '@/constants/theme';
import { useAppear } from '@/lib/motion';

const toes = [
  { angle: -14, cx: 727, cy: 354, rx: 26, ry: 36 },
  { angle: -6, cx: 792, cy: 288, rx: 30, ry: 41 },
  { angle: 8, cx: 882, cy: 288, rx: 30, ry: 41 },
  { angle: 16, cx: 953, cy: 346, rx: 29, ry: 39 },
];

type HouseLogoProps = { background: string; color?: string; height?: number; toes?: boolean };

/** Casa con huella: los reencuentros y la comunidad. `background` recorta los dedos. */
export function HouseLogo({
  background,
  color = colors.verdeProfundo,
  height = 70,
  toes: hasToes = true,
}: HouseLogoProps) {
  return (
    <Svg
      accessibilityLabel="Casa con huella"
      width={(height * 535) / 475}
      height={height}
      viewBox="575 55 535 475"
      fill={background}>
      <Path
        fill={color}
        d="M866 82L1080 245Q1100 262 1085 278Q1078 285 1066 285H1049V456A55 55 0 0 1 994 511H930Q920 511 924 500C935 480 936 470 936 450C936 395 893 353 845 353C797 353 753 395 753 450C753 470 754 485 760 500Q762 511 754 511H687A55 55 0 0 1 632 456V285H616Q604 285 597 278Q582 262 602 245L814 82Q840 64 866 82Z"
      />
      {(hasToes ? toes : []).map(({ angle, ...toe }) => (
        <G key={toe.cx} transform={`rotate(${angle} ${toe.cx} ${toe.cy})`}>
          <Ellipse {...toe} />
        </G>
      ))}
    </Svg>
  );
}

type HouseWithToesProps = Required<Omit<HouseLogoProps, 'toes'>> & {
  /** Cuándo aparece el primer dedo, en milisegundos. */
  delay: number;
};

/** La misma casa, con los dedos de la huella que aparecen uno por uno. */
export function HouseWithToes({ background, color, height, delay }: HouseWithToesProps) {
  const appear = useAppear();
  const scale = height / 475;
  return (
    <View>
      <HouseLogo background={background} color={color} height={height} toes={false} />
      {toes.map(({ angle, cx, cy, rx, ry }, index) => (
        <View
          key={cx}
          style={[
            styles.toe,
            {
              left: (cx - rx - 575) * scale,
              top: (cy - ry - 55) * scale,
              transform: [{ rotate: `${angle}deg` }],
            },
          ]}>
          <Animated.View
            style={appear({
              from: { opacity: 0, transform: [{ scale: 0.6 }] },
              duration: 220,
              delay: delay + index * 60,
              pop: true,
            })}>
            <Svg width={rx * 2 * scale} height={ry * 2 * scale} viewBox={`0 0 ${rx * 2} ${ry * 2}`}>
              <Ellipse cx={rx} cy={ry} rx={rx} ry={ry} fill={background} />
            </Svg>
          </Animated.View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ toe: { position: 'absolute' } });
