import { useRouter } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { LoadState } from '@/components/load-state';
import { colors, fonts } from '@/constants/theme';

/** Lo que se ve si la ficha todavía no carga o ya no existe. */
export function PetMissing({ loaded, failed }: { loaded: boolean; failed: boolean }) {
  const router = useRouter();
  return (
    <AccountScreen title="Ficha" back={{ onPress: () => router.dismissTo('/mis-mascotas') }}>
      {loaded ? (
        <Text style={styles.text}>Esta ficha ya no existe.</Text>
      ) : (
        <LoadState failed={failed} />
      )}
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
});
