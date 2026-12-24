import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';
import { MAX_KM, MIN_KM } from '@/lib/nearby';

type KmSliderProps = {
  label: string;
  value: number;
  /** Mientras se arrastra. */
  onChange?: (km: number) => void;
  /** Al soltarlo. */
  onCommit?: (km: number) => void;
};

/** Distancia de 1 a 10 km. */
export function KmSlider({ label, value, onChange, onCommit }: KmSliderProps) {
  const [dragged, setDragged] = useState<number | null>(null);
  const km = dragged ?? value;
  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.km}>{km} km</Text>
      </View>
      <Slider
        accessibilityLabel={`${label}, en kilómetros`}
        minimumValue={MIN_KM}
        maximumValue={MAX_KM}
        step={1}
        value={value}
        onValueChange={(next) => {
          setDragged(next);
          onChange?.(next);
        }}
        onSlidingComplete={(next) => {
          setDragged(null);
          onCommit?.(next);
        }}
        minimumTrackTintColor={colors.verdeProfundo}
        maximumTrackTintColor={colors.bordeCampo}
        thumbTintColor={colors.verdeProfundo}
        style={styles.slider}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  label: { flex: 1, fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  km: { fontFamily: fonts.titulo, fontSize: 24, color: colors.tinta },
  slider: { height: 48 },
});
