import { useLocalSearchParams, useRouter } from 'expo-router';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';

/** CON-08: el reporte ya quedó guardado. */
export default function ReporteEnviadoScreen() {
  const router = useRouter();
  const { bloqueada } = useLocalSearchParams<{ bloqueada?: string }>();
  const goHome = () => router.dismissTo('/');
  return (
    <AccountScreen
      back={{ cerrar: true, onPress: goHome }}
      footer={<Button label="Volver al inicio" onPress={goHome} />}>
      <Hero icon="escudo" title="Gracias por avisar">
        Una persona revisará este caso.
        {bloqueada
          ? ' Mientras tanto, ya no verás publicaciones ni mensajes de esta cuenta. Puedes desbloquearla en Ajustes.'
          : ''}
      </Hero>
    </AccountScreen>
  );
}
