import { StyleSheet, Text } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/session';

/** No se pudo saber si la cuenta ya aceptó los permisos. Al volver la conexión, sigue sola. */
export default function SinConexionScreen() {
  const { signOut } = useSession();
  return (
    <AccountScreen
      title="Sin conexión"
      footer={<Button label="Cerrar sesión" variant="texto" onPress={signOut} />}>
      <Text style={styles.text}>
        No pudimos cargar tu cuenta. Revisa tu conexión a internet: la app seguirá sola cuando
        vuelva.
      </Text>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
});
