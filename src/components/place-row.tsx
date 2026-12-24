import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Press } from '@/components/press';
import { colors, fonts, spacing } from '@/constants/theme';

type PlaceRowProps = {
  title: string;
  /** Una o varias líneas con el lugar y la hora. */
  details: string[];
  marked: boolean;
  /** Qué dice el botón a un lector de pantalla. */
  label: string;
  locating?: boolean;
  onPress: () => void;
};

/** Lugar de un formulario, con el botón para marcarlo o cambiarlo en el mapa. */
export function PlaceRow({
  title,
  details,
  marked,
  label,
  locating = false,
  onPress,
}: PlaceRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        {locating ? <ActivityIndicator color={colors.tinta} /> : <Icon name="marcador" />}
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {details.map((detail) => (
          <Text key={detail} style={styles.detail}>
            {detail}
          </Text>
        ))}
      </View>
      <Press
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={styles.change}>
        <Text style={styles.changeText}>{marked ? 'Cambiar' : 'Marcar'}</Text>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: spacing.xs,
    gap: spacing.sm,
    borderRadius: 24,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  title: { fontFamily: fonts.textoFuerte, fontSize: 15, lineHeight: 20, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
  change: { minHeight: 48, paddingHorizontal: spacing.sm, justifyContent: 'center' },
  changeText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.verdeProfundo },
});
