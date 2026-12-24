import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { PhotoPages } from '@/components/photo-pages';
import { PhotoViewer } from '@/components/photo-viewer';

type PhotoGalleryProps = {
  paths: string[];
  /** Empieza por "Foto". */
  label: string;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
};

/** Fotos guardadas: se pasan con el dedo y, al tocarlas, se ven enteras. */
export function PhotoGallery({ paths, label, iconSize, style }: PhotoGalleryProps) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <PhotoPages paths={paths} label={label} iconSize={iconSize} onPress={setOpen} style={style} />
      <PhotoViewer paths={paths} label={label} index={open} onClose={() => setOpen(null)} />
    </>
  );
}
