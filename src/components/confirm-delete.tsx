import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { colors, fonts, radius, spacing } from '@/constants/theme';

type ConfirmDeleteProps = {
  question: string;
  onKeep: () => void;
  onDelete: () => void;
  deleting?: boolean;
};

/** Pregunta antes de eliminar. Va en lugar de los otros botones para que quepa sin bajar la pantalla. */
export function ConfirmDelete({
  question,
  onKeep,
  onDelete,
  deleting = false,
}: ConfirmDeleteProps) {
  return (
    <View style={styles.box}>
      <Text accessibilityLiveRegion="polite" style={styles.text}>
        {question}
      </Text>
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button label="Conservar" variant="suave" onPress={onKeep} disabled={deleting} />
        </View>
        <View style={styles.button}>
          <Button label="Sí, eliminar" variant="peligro" onPress={onDelete} loading={deleting} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.errorClaro,
  },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  button: { flex: 1 },
  text: {
    fontFamily: fonts.textoFuerte,
    fontSize: 16,
    lineHeight: 22,
    color: colors.errorOscuro,
  },
});
