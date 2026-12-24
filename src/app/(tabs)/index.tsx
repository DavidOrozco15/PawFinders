import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Logo } from '@/components/logo';
import { Tile } from '@/components/tile';
import { colors, fonts, radius, spacing } from '@/constants/theme';

/** MAP-01: panel de inicio. El bloque del mapa mostrará el mapa en vivo. */
export default function InicioScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.header}>
        <Logo />
        <Text accessibilityRole="header" style={styles.brand}>
          PawFinders
        </Text>
      </View>

      <Link href="/mapa" asChild>
        <Pressable accessibilityRole="link" style={styles.map}>
          <Icon name="mapa" size={56} color={colors.verde} />
          <View style={styles.mapLabel}>
            <Text style={styles.mapText}>Ver el mapa</Text>
            <Icon name="flecha" size={20} />
          </View>
        </Pressable>
      </Link>

      <View style={styles.row}>
        <Tile
          href="/publicar/mascota"
          icon="alerta"
          label="Perdí mi mascota"
          color={colors.amarillo}
        />
        <Tile
          href="/publicar"
          icon="ojo"
          label="Vi o encontré una mascota"
          color={colors.turquesa}
        />
      </View>
      <View style={styles.row}>
        <Tile
          href="/mis-mascotas"
          icon="huella"
          label="Mis mascotas"
          color={colors.turquesaClaro}
        />
        <Tile
          href="/ayuda"
          icon="ayuda"
          label="Ayuda y emergencias"
          color={colors.blanco}
          iconBackground={colors.turquesaClaro}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  brand: { fontFamily: fonts.titulo, fontSize: 26, color: colors.verdeProfundo },
  row: { flexDirection: 'row', gap: spacing.sm },
  map: {
    minHeight: 226,
    padding: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapLabel: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mapText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
});
