import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Intro } from '@/components/note';
import { EmailField } from '@/components/text-field';
import { getAuthErrorMessage } from '@/lib/auth-errors';
import { useSession } from '@/lib/session';
import { getEmailError } from '@/lib/validation';

/** CTA-06: pide el enlace para cambiar la contraseña. */
export default function OlvideClaveScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { resetPassword } = useSession();
  const [email, setEmail] = useState(params.email ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailError = getEmailError(email);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (emailError) return;
    setLoading(true);
    try {
      await resetPassword(email);
      router.push({ pathname: '/clave-enviada', params: { email: email.trim() } });
    } catch (cause) {
      setError(getAuthErrorMessage(cause));
    }
    setLoading(false);
  };

  return (
    <AccountScreen
      title="Cambiar contraseña"
      back={{ onPress: () => router.dismissTo('/iniciar-sesion') }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Enviar enlace" onPress={submit} loading={loading} />
        </>
      }>
      <Intro>
        Escribe el correo de tu cuenta y te enviamos un enlace para crear otra contraseña.
      </Intro>
      <EmailField
        value={email}
        onChangeText={setEmail}
        error={submitted ? emailError : null}
        returnKeyType="send"
        onSubmitEditing={submit}
      />
    </AccountScreen>
  );
}
