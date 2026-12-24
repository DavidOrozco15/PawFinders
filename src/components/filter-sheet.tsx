import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { IconButton } from '@/components/icon-button';
import { Note } from '@/components/note';
import { Sheet } from '@/components/sheet';
import { colors, fonts, spacing } from '@/constants/theme';
import {
  defaultFilters,
  filterPosts,
  MAX_KM,
  MIN_KM,
  type Filters,
  type NearbyPost,
} from '@/lib/nearby';

type FilterSheetProps = {
  visible: boolean;
  filters: Filters;
  /** Reportes sin filtrar, para contar los resultados. */
  posts: NearbyPost[];
  /** Sin ubicación no se puede filtrar por distancia. */
  located: boolean;
  onClose: () => void;
  onApply: (filters: Filters) => void;
};

/** MAP-04: filtros del mapa y de la lista. */
export function FilterSheet({ visible, onClose, ...props }: FilterSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} closeLabel="Cerrar sin cambiar los filtros" gap={18}>
      <FilterSheetContent onClose={onClose} {...props} />
    </Sheet>
  );
}

const speciesFilters = [
  { value: 'todas', label: 'Todas' },
  { value: 'perro', label: 'Perros' },
  { value: 'gato', label: 'Gatos' },
  { value: 'otra', label: 'Otros' },
] as const;

const statusFilters = [
  { value: 'todas', label: 'Ambas' },
  { value: 'perdida', label: 'Perdidas' },
  { value: 'encontrada', label: 'Encontradas' },
] as const;

function FilterSheetContent({
  filters,
  posts,
  located,
  onClose,
  onApply,
}: Omit<FilterSheetProps, 'visible'>) {
  const [draft, setDraft] = useState(filters);
  const amount = filterPosts(posts, draft).length;
  const change = (changes: Partial<Filters>) => setDraft((current) => ({ ...current, ...changes }));

  return (
    <>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          Filtrar el mapa
        </Text>
        <IconButton icon="equis" label="Cerrar filtros" onPress={onClose} />
      </View>
      <Chips
        label="Especie"
        required
        options={speciesFilters}
        value={draft.species ?? 'todas'}
        onChange={(value) => change({ species: value === 'todas' ? null : value })}
      />
      <Chips
        label="Estado"
        required
        options={statusFilters}
        value={draft.status ?? 'todas'}
        onChange={(value) => change({ status: value === 'todas' ? null : value })}
      />
      <View>
        <View style={styles.distance}>
          <Text style={styles.label}>Distancia desde ti</Text>
          <Text style={styles.km}>{located ? `${draft.km} km` : 'Toda la ciudad'}</Text>
        </View>
        <Slider
          accessibilityLabel="Distancia desde ti, en kilómetros"
          minimumValue={MIN_KM}
          maximumValue={MAX_KM}
          step={1}
          value={draft.km}
          disabled={!located}
          onValueChange={(km) => change({ km })}
          minimumTrackTintColor={colors.verdeProfundo}
          maximumTrackTintColor={colors.bordeCampo}
          thumbTintColor={colors.verdeProfundo}
          style={styles.slider}
        />
        {located ? null : (
          <Note icon="ubicacion">Para filtrar por distancia necesitamos tu ubicación.</Note>
        )}
      </View>
      <Button
        label={
          amount === 0
            ? 'Sin mascotas con estos filtros'
            : `Ver ${amount} mascota${amount === 1 ? '' : 's'}`
        }
        onPress={() => onApply(draft)}
      />
      <Button label="Quitar filtros" variant="texto" onPress={() => setDraft(defaultFilters)} />
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontFamily: fonts.titulo, fontSize: 26, color: colors.tinta },
  distance: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  label: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  km: { fontFamily: fonts.titulo, fontSize: 24, color: colors.tinta },
  slider: { height: 48 },
});
