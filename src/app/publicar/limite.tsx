import { useRouter } from 'expo-router';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { colors } from '@/constants/theme';

/** SEG-08: tercera publicación del mismo día. */
export default function LimiteScreen() {
  const router = useRouter();
  const goHome = () => router.dismissTo('/');
  return (
    <AccountScreen
      back={{ cerrar: true, onPress: goHome }}
      footer={
        <>
          <Button label="Ver mis publicaciones" onPress={() => router.push('/mis-publicaciones')} />
          <Button label="Volver al inicio" variant="texto" onPress={goHome} />
        </>
      }>
      <Hero icon="reloj" title="Ya publicaste 2 mascotas hoy" color={colors.amarillo}>
        Ponemos un límite para evitar reportes falsos. Podrás publicar otra mañana. Tu borrador
        queda guardado en este teléfono.
      </Hero>
    </AccountScreen>
  );
}
