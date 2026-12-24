import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { IconButton } from '@/components/icon-button';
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <FilterSheetContent onClose={onClose} {...props} />
    </Modal>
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
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(filters);
  const amount = filterPosts(posts, draft).length;
  const change = (changes: Partial<Filters>) => setDraft((current) => ({ ...current, ...changes }));

  return (
    <View style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar sin cambiar los filtros"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View style={styles.sheet}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.md }]}>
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
              <Text style={styles.note}>Para filtrar por distancia necesitamos tu ubicación.</Text>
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
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(18,48,46,0.5)' },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: colors.hueso,
  },
  content: { padding: spacing.md, paddingTop: spacing.lg, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontFamily: fonts.titulo, fontSize: 26, color: colors.tinta },
  distance: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  label: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  km: { fontFamily: fonts.titulo, fontSize: 24, color: colors.tinta },
  slider: { height: 48 },
  note: { fontFamily: fonts.textoSemi, fontSize: 14, color: colors.tintaSuave },
});
