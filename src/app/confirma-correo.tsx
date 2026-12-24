import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { AccountScreen, Hero, Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { ResendButton } from '@/components/resend-button';
import { getAuthErrorMessage } from '@/lib/auth-errors';
import { useSession } from '@/lib/session';

/** CTA-03. Al confirmar, la sesión cambia de estado y la app pasa sola a las normas. */
export default function ConfirmaCorreoScreen() {
  const { user, verificationFailed, checkVerification, resendVerification, signOut } = useSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // La persona vuelve de su correo: se revisa sin que tenga que tocar el botón.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkVerification().catch(() => {});
    });
    return () => subscription.remove();
  }, [checkVerification]);

  const check = async () => {
    setError(null);
    setLoading(true);
    try {
      const verified = await checkVerification();
      if (!verified) setError('Todavía no está confirmado. Abre el enlace del correo.');
    } catch (cause) {
      setError(getAuthErrorMessage(cause));
    }
    setLoading(false);
  };

  return (
    <AccountScreen
      back={{ label: 'Salir y usar otro correo', onPress: signOut }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Ya lo confirmé" onPress={check} loading={loading} />
          <ResendButton onSend={resendVerification} />
        </>
      }>
      <Hero icon="correo" title="Confirma tu correo">
        {verificationFailed ? (
          <>
            No pudimos enviar el enlace a <Strong>{user?.email}</Strong>. Toca “Enviar otro enlace”.
          </>
        ) : (
          <>
            Enviamos un enlace a <Strong>{user?.email}</Strong>. Ábrelo para activar tu cuenta. Si
            no lo ves, revisa el correo no deseado.
          </>
        )}
      </Hero>
    </AccountScreen>
  );
}
