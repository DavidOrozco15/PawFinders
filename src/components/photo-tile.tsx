import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { colors, fonts } from '@/constants/theme';
import type { PhotoDraft } from '@/lib/photos';

type PhotoTileProps = {
  photo: PhotoDraft;
  label: string;
  /** Por qué conviene la foto, mientras no haya una. */
  reason: string;
  onPress: () => void;
};

/** Foto de un formulario corto: se toca para agregarla o cambiarla. */
export function PhotoTile({ photo, label, reason, onPress }: PhotoTileProps) {
  const hasPhoto = Boolean(photo.uri ?? photo.path);
  return (
    <View style={styles.row}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={hasPhoto ? 'Cambiar foto' : 'Agregar foto'}
        onPress={onPress}>
        {hasPhoto ? (
          <Photo
            path={photo.path}
            uri={photo.uri}
            label={label}
            icon="huella"
            style={styles.photo}
          />
        ) : (
          <View style={[styles.photo, styles.empty]}>
            <Icon name="camara" size={30} />
            <Text style={styles.text}>Tomar foto</Text>
          </View>
        )}
      </Press>
      <Text style={styles.reason}>{hasPhoto ? 'Toca la foto para cambiarla.' : reason}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: { width: 120, height: 112, borderRadius: 26 },
  empty: {
    gap: 6,
    backgroundColor: colors.turquesa,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  reason: {
    flex: 1,
    fontFamily: fonts.texto,
    fontSize: 15,
    lineHeight: 21,
    color: colors.tintaSuave,
  },
});
