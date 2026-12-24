import { useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { usePlaceSearch, type FoundPlace } from '@/lib/place-search';

/** Escribe un lugar y elígelo de la lista. */
export function PlaceSearch({ onSelect }: { onSelect: (place: FoundPlace) => void }) {
  const [text, setText] = useState('');
  const { active, places, failed, retry } = usePlaceSearch(text);

  const select = (place: FoundPlace) => {
    Keyboard.dismiss();
    setText('');
    onSelect(place);
  };

  return (
    <View style={styles.group}>
      <TextField
        label="Buscar un lugar"
        value={text}
        onChangeText={setText}
        maxLength={100}
        autoCapitalize="sentences"
        returnKeyType="search"
        placeholder="Parque San Pío, Cañaveral, Calle 48…"
      />
      {active ? (
        <View accessibilityLiveRegion="polite" style={styles.list}>
          {failed ? (
            <>
              <Text style={styles.message}>
                No pudimos buscar. Revisa tu conexión, o mueve el mapa hasta el lugar.
              </Text>
              <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
                <Text style={styles.retryText}>Intentar otra vez</Text>
              </Pressable>
            </>
          ) : !places ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.tinta} />
              <Text style={styles.detail}>Buscando…</Text>
            </View>
          ) : places.length === 0 ? (
            <Text style={styles.message}>
              No encontramos ese lugar. Prueba con un barrio o un parque cercano, o mueve el mapa.
            </Text>
          ) : (
            places.map((place) => (
              <Pressable
                key={place.id}
                accessibilityRole="button"
                accessibilityLabel={[place.name, place.detail].filter(Boolean).join('. ')}
                onPress={() => select(place)}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
                <Icon name="marcador" size={22} />
                <View style={styles.optionText}>
                  <Text style={styles.name}>{place.name}</Text>
                  {place.detail ? <Text style={styles.detail}>{place.detail}</Text> : null}
                </View>
              </Pressable>
            ))
          )}
          <Text style={styles.credit}>© Colaboradores de OpenStreetMap</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  list: { padding: 6, borderRadius: radius.boton, backgroundColor: colors.blanco },
  option: {
    minHeight: 56,
    padding: 10,
    gap: spacing.sm,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pressed: { backgroundColor: colors.turquesaClaro },
  optionText: { flex: 1 },
  name: { fontFamily: fonts.textoFuerte, fontSize: 16, lineHeight: 21, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 14, lineHeight: 19, color: colors.tintaSuave },
  loading: { minHeight: 56, padding: 10, gap: 10, flexDirection: 'row', alignItems: 'center' },
  message: {
    padding: 10,
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 21,
    color: colors.tinta,
  },
  retry: { minHeight: 48, paddingHorizontal: 10, justifyContent: 'center' },
  retryText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.verdeProfundo },
  credit: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontFamily: fonts.textoSemi,
    fontSize: 13,
    color: colors.tintaSuave,
  },
});
