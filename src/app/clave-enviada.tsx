import { useLocalSearchParams, useRouter } from 'expo-router';

import { AccountScreen, Hero, Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { ResendButton } from '@/components/resend-button';
import { useSession } from '@/lib/session';

export default function ClaveEnviadaScreen() {
  const router = useRouter();
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const { resetPassword } = useSession();
  return (
    <AccountScreen
      back={{ onPress: () => router.dismissTo('/olvide-clave') }}
      footer={
        <>
          <Button
            label="Volver a iniciar sesión"
            onPress={() => router.dismissTo('/iniciar-sesion')}
          />
          <ResendButton onSend={() => resetPassword(email)} />
        </>
      }>
      <Hero icon="enviado" title="Revisa tu correo">
        Si <Strong>{email}</Strong> tiene una cuenta, ya le enviamos el enlace para cambiar la
        contraseña.
      </Hero>
    </AccountScreen>
  );
}
