import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { PermissionCard } from '@/components/permission-card';
import { EmailField, TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getAuthErrorMessage } from '@/lib/auth-errors';
import { consents, dataPermission } from '@/lib/consents';
import { useSession } from '@/lib/session';
import { getEmailError, getPasswordChecks, getPasswordError } from '@/lib/validation';

/** CTA-01 y CTA-02. */
export default function RegistroScreen() {
  const router = useRouter();
  const { signUp } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adult, setAdult] = useState(false);
  const [dataUse, setDataUse] = useState(false);
  // Los errores salen al primer intento y desde ahí se actualizan al escribir.
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailError = getEmailError(email);
  const passwordError = getPasswordError(password);
  const consentsMissing = !adult || !dataUse;

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (emailError || passwordError || consentsMissing) return;
    setLoading(true);
    try {
      await signUp(email, password);
    } catch (cause) {
      setError(getAuthErrorMessage(cause));
      setLoading(false);
    }
  };

  return (
    <AccountScreen
      title="Crear cuenta"
      back={{ onPress: () => router.dismissTo('/bienvenida') }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Crear cuenta" onPress={submit} loading={loading} />
          <Button
            label="Ya tengo cuenta"
            variant="texto"
            onPress={() => router.replace('/iniciar-sesion')}
          />
        </>
      }>
      <EmailField
        value={email}
        onChangeText={setEmail}
        error={submitted ? emailError : null}
        returnKeyType="next"
      />
      <View style={styles.password}>
        <TextField
          label="Contraseña"
          password
          value={password}
          onChangeText={setPassword}
          placeholder="Mínimo 8 caracteres"
          autoComplete="new-password"
          textContentType="newPassword"
          error={submitted ? passwordError : null}
          hint="8 caracteres o más, con una mayúscula y un número."
        />
        {submitted && passwordError
          ? getPasswordChecks(password).map(({ label, met }) => (
              <View
                key={label}
                accessible
                accessibilityLabel={`${label}: ${met ? 'listo' : 'falta'}`}
                style={styles.check}>
                <Icon
                  name={met ? 'listo' : 'equis'}
                  size={18}
                  color={met ? colors.verdeProfundo : colors.error}
                />
                <Text
                  style={[styles.checkText, { color: met ? colors.verdeProfundo : colors.error }]}>
                  {label}
                </Text>
              </View>
            ))
          : null}
      </View>
      <View style={styles.consents}>
        <View style={styles.age}>
          <Checkbox label={consents.edad.label} checked={adult} onChange={setAdult} />
        </View>
        <PermissionCard
          title="Así cuidamos tus datos"
          icon="escudo"
          points={dataPermission.points}
          link={{ label: 'Leer la política completa', onPress: () => router.push('/politica') }}>
          <Checkbox label={consents.datos.label} checked={dataUse} onChange={setDataUse} />
        </PermissionCard>
        {submitted && consentsMissing ? (
          <FieldError>Marca las dos casillas para crear la cuenta</FieldError>
        ) : null}
      </View>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  password: { gap: spacing.xs },
  check: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkText: { fontFamily: fonts.textoFuerte, fontSize: 15 },
  consents: { gap: spacing.sm },
  age: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
});
