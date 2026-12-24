import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GoogleLogo } from '@/components/google-logo';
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GoogleSheetContent onClose={onClose} onToken={onToken} />
    </Modal>
  );
}

function GoogleSheetContent({ onClose, onToken }: Omit<GoogleSheetProps, 'visible'>) {
  const insets = useSafeAreaInsets();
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
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar sin elegir una cuenta"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View style={styles.sheet}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.md }]}>
          <Text accessibilityRole="header" style={styles.title}>
            Elige una cuenta de prueba
          </Text>
          <Tip icon="escudo">
            Son cuentas inventadas para probar la app. Aquí no se usa tu cuenta de Google.
          </Tip>
          <View style={styles.accounts}>
            {testGoogleAccounts.map((account) => (
              <Pressable
                key={account.email}
                accessibilityRole="button"
                accessibilityLabel={`${account.name}, ${account.email}`}
                onPress={() => choose(account)}
                style={({ pressed }) => [styles.account, pressed && styles.pressed]}>
                <GoogleLogo size={24} />
                <View style={styles.texts}>
                  <Text style={styles.name}>{account.name}</Text>
                  <Text style={styles.email}>{account.email}</Text>
                </View>
              </Pressable>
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
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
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
  content: { padding: spacing.md, paddingTop: spacing.lg, gap: 14 },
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
  pressed: { transform: [{ scale: 0.98 }] },
  texts: { flex: 1 },
  name: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  email: { fontFamily: fonts.texto, fontSize: 15, color: colors.tintaSuave },
});
