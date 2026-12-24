import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GoogleLogo } from '@/components/google-logo';
import { Press } from '@/components/press';
import { Sheet } from '@/components/sheet';
import { EmailField } from '@/components/text-field';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getTestGoogleToken, testGoogleAccounts, type TestGoogleAccount } from '@/lib/test-google';
import { getEmailError } from '@/lib/validation';

type GoogleSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Entrega el permiso de la cuenta elegida. */
  onToken: (token: string) => void;
};

/** Hace las veces de la lista de cuentas de Google mientras se programa con los emuladores. */
export function GoogleSheet({ visible, onClose, onToken }: GoogleSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} closeLabel="Cerrar sin elegir una cuenta">
      <GoogleSheetContent onClose={onClose} onToken={onToken} />
    </Sheet>
  );
}

function GoogleSheetContent({ onClose, onToken }: Omit<GoogleSheetProps, 'visible'>) {
  const [other, setOther] = useState(false);
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const emailError = getEmailError(email);

  const choose = (account: TestGoogleAccount) => onToken(getTestGoogleToken(account));
  const chooseOther = () => {
    setSubmitted(true);
    if (!emailError) choose({ email, name: '' });
  };

  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>
        Elige una cuenta de prueba
      </Text>
      <Tip icon="escudo">
        Son cuentas inventadas para probar la app. Aquí no se usa tu cuenta de Google.
      </Tip>
      <View style={styles.accounts}>
        {testGoogleAccounts.map((account) => (
          <Press
            key={account.email}
            accessibilityRole="button"
            accessibilityLabel={`${account.name}, ${account.email}`}
            onPress={() => choose(account)}
            style={styles.account}>
            <GoogleLogo size={24} />
            <View style={styles.texts}>
              <Text style={styles.name}>{account.name}</Text>
              <Text style={styles.email}>{account.email}</Text>
            </View>
          </Press>
        ))}
      </View>
      {other ? (
        <>
          <EmailField
            value={email}
            onChangeText={setEmail}
            error={submitted ? emailError : null}
            returnKeyType="go"
            onSubmitEditing={chooseOther}
          />
          <Button label="Usar este correo" onPress={chooseOther} />
        </>
      ) : (
        <Button label="Usar otro correo" variant="suave" onPress={() => setOther(true)} />
      )}
      <Button label="Cancelar" variant="texto" onPress={onClose} />
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.titulo, fontSize: 27, lineHeight: 31, color: colors.tinta },
  accounts: { gap: 10 },
  account: {
    minHeight: 68,
    padding: spacing.md,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  texts: { flex: 1 },
  name: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  email: { fontFamily: fonts.texto, fontSize: 15, color: colors.tintaSuave },
});
