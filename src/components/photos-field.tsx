import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { PhotoSheet } from '@/components/photo-sheet';
import { Press } from '@/components/press';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { describePhoto, getMainPhoto, MAX_PHOTOS } from '@/lib/photo-list';
import type { PhotoDraft } from '@/lib/photos';

type PhotosFieldProps = {
  photos: PhotoDraft[];
  onChange: (photos: PhotoDraft[]) => void;
  /** Empieza por "Foto". */
  label: string;
  /** Por qué conviene la foto, en la pantalla que la pide. */
  reason: string;
  /** Consejo que se lee en el formulario. */
  hint?: string;
  /** La última foto se cambia, pero no se quita. */
  required?: boolean;
  error?: string | null;
};

const toDraft = (uri: string): PhotoDraft => ({ path: null, uri });

/** Hasta 4 fotos de una mascota. La primera es la principal. */
export function PhotosField({
  photos,
  onChange,
  label,
  reason,
  hint = 'Hasta 4: la cara, el cuerpo entero y sus señas.',
  required = false,
  error,
}: PhotosFieldProps) {
  /** Foto que se va a cambiar, o `photos.length` para agregar. */
  const [open, setOpen] = useState<number | null>(null);
  // Mientras la hoja se cierra, conserva lo que mostraba.
  const [last, setLast] = useState(0);
  if (open !== null && open !== last) setLast(open);

  const total = photos.length;
  const index = open ?? last;
  const editing = index < total;
  const free = MAX_PHOTOS - total;
  const others = photos.filter((_, position) => position !== index);

  const renderPhoto = (position: number) => (
    <Photo
      {...getMainPhoto(photos.slice(position))}
      label={describePhoto(label, position, total)}
      icon="huella"
      iconSize={position === 0 ? 64 : 30}
      style={StyleSheet.absoluteFill}
    />
  );
  const renderTile = (position: number) => (
    <Press
      key={photos[position].uri ?? photos[position].path}
      accessibilityRole="button"
      accessibilityLabel={
        total === 1
          ? 'Cambiar foto'
          : `Cambiar foto ${position + 1}${position === 0 ? ', la principal' : ''}`
      }
      onPress={() => setOpen(position)}
      style={position === 0 ? styles.main : styles.thumb}>
      {renderPhoto(position)}
      {position === 0 && total > 1 ? <Text style={styles.badge}>Principal</Text> : null}
    </Press>
  );

  return (
    <View style={styles.field}>
      {total > 0 ? renderTile(0) : <View style={styles.main}>{renderPhoto(0)}</View>}
      {total > 1 ? (
        <View style={styles.row}>
          {photos.slice(1).map((_, position) => renderTile(position + 1))}
          {Array.from({ length: free }, (_, position) => (
            <View key={position} style={styles.space} />
          ))}
        </View>
      ) : null}
      {error ? <FieldError>{error}</FieldError> : null}
      <Text style={styles.hint}>
        {total > 1
          ? 'La principal sale en el mapa y en el cartel. Toca una foto para cambiarla, quitarla o ponerla de principal.'
          : hint}
      </Text>
      {free > 0 ? (
        <Button
          label={total > 0 ? 'Agregar más fotos' : 'Agregar foto'}
          variant="suave"
          icon={<Icon name="camara" />}
          onPress={() => setOpen(total)}
        />
      ) : null}

      <PhotoSheet
        visible={open !== null}
        title={editing ? 'Cambia esta foto' : total > 0 ? 'Agrega más fotos' : undefined}
        reason={reason}
        amount={editing ? 1 : free}
        onClose={() => setOpen(null)}
        onPick={(uris) =>
          onChange(
            editing
              ? photos.map((photo, position) => (position === index ? toDraft(uris[0]) : photo))
              : [...photos, ...uris.map(toDraft)].slice(0, MAX_PHOTOS),
          )
        }
        onMakeMain={editing && index > 0 ? () => onChange([photos[index], ...others]) : undefined}
        onRemove={editing && (total > 1 || !required) ? () => onChange(others) : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  main: { height: 212, borderRadius: radius.bloque, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: spacing.sm },
  thumb: { flex: 1, height: 96, borderRadius: 22, overflow: 'hidden' },
  space: { flex: 1 },
  badge: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: colors.blanco,
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    color: colors.tinta,
  },
  hint: { fontFamily: fonts.texto, fontSize: 15, lineHeight: 21, color: colors.tintaSuave },
});
