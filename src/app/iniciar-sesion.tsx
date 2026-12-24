import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { GoogleButton } from '@/components/google-button';
import { Icon } from '@/components/icon';
import { EmailField, TextField } from '@/components/text-field';
import { colors, fonts, spacing } from '@/constants/theme';
import { getAuthErrorMessage, getErrorCode } from '@/lib/auth-errors';
import { useSession } from '@/lib/session';
import { getEmailError } from '@/lib/validation';

/** CTA-05 y SEG-03. */
export default function IniciarSesionScreen() {
  const router = useRouter();
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Firebase decide cuánto dura el bloqueo: al escribir de nuevo se puede reintentar.
  const [blocked, setBlocked] = useState(false);

  const emailError = getEmailError(email);
  const passwordError = password ? null : 'Escribe tu contraseña';

  const edit = (setValue: (value: string) => void) => (value: string) => {
    setValue(value);
    setError(null);
    setBlocked(false);
  };

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (emailError || passwordError) return;
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (cause) {
      if (getErrorCode(cause) === 'auth/too-many-requests') setBlocked(true);
      else setError(getAuthErrorMessage(cause));
      setLoading(false);
    }
  };

  const openReset = () => router.push({ pathname: '/olvide-clave', params: { email } });

  return (
    <AccountScreen
      title="Iniciar sesión"
      back={{ onPress: () => router.dismissTo('/bienvenida') }}
      footer={
        blocked ? (
          <>
            <Button label="Cambiar mi contraseña" onPress={openReset} />
            <Button label="Entrar" onPress={submit} disabled />
          </>
        ) : (
          <>
            {error ? <FieldError>{error}</FieldError> : null}
            <Button label="Entrar" onPress={submit} loading={loading} />
            <Button
              label="Crear una cuenta"
              variant="texto"
              onPress={() => router.replace('/registro')}
            />
          </>
        )
      }>
      {blocked ? (
        <View accessibilityRole="alert" style={styles.blocked}>
          <Icon name="candado" size={22} color={colors.errorOscuro} />
          <Text style={styles.blockedText}>
            <Text style={styles.blockedTitle}>Cuenta bloqueada por un rato. </Text>
            Hubo varios intentos fallidos. Vuelve a intentar más tarde o cambia tu contraseña.
          </Text>
        </View>
      ) : null}
      <GoogleButton divider />
      <EmailField
        value={email}
        onChangeText={edit(setEmail)}
        error={submitted ? emailError : null}
        returnKeyType="next"
      />
      <TextField
        label="Contraseña"
        password
        value={password}
        onChangeText={edit(setPassword)}
        autoComplete="current-password"
        textContentType="password"
        error={submitted ? passwordError : null}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {blocked ? null : (
        <Pressable accessibilityRole="link" onPress={openReset} style={styles.link}>
          <Text style={styles.linkText}>Olvidé mi contraseña</Text>
        </Pressable>
      )}
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  blocked: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 24,
    backgroundColor: colors.errorClaro,
  },
  blockedText: {
    flex: 1,
    fontFamily: fonts.texto,
    fontSize: 15,
    lineHeight: 21,
    color: colors.errorOscuro,
  },
  blockedTitle: { fontFamily: fonts.textoFuerte },
  link: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: {
    fontFamily: fonts.textoFuerte,
    fontSize: 16,
    color: colors.verdeProfundo,
    textDecorationLine: 'underline',
  },
});
