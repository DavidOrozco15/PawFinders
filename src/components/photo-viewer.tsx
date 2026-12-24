import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { PhotoPages } from '@/components/photo-pages';
import { colors, spacing } from '@/constants/theme';

type PhotoViewerProps = {
  paths: string[];
  label: string;
  /** Foto que se abre, o `null` si está cerrado. */
  index: number | null;
  onClose: () => void;
};

/** Las fotos enteras, a toda la pantalla. */
export function PhotoViewer({ paths, label, index, onClose }: PhotoViewerProps) {
  const insets = useSafeAreaInsets();
  // Mientras se cierra, conserva la foto que estaba abierta.
  const [last, setLast] = useState(0);
  if (index !== null && index !== last) setLast(index);
  return (
    <Modal visible={index !== null} animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <PhotoPages
          paths={paths}
          label={label}
          initial={index ?? last}
          fit="contain"
          counterStyle={{ bottom: insets.bottom + spacing.md }}
          style={styles.root}
        />
        <IconButton
          icon="equis"
          label="Cerrar las fotos"
          onPress={onClose}
          style={[styles.close, { top: insets.top + spacing.sm }]}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.tinta },
  close: { position: 'absolute', left: spacing.md },
});
