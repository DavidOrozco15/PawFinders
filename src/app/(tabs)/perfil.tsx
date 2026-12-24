import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { PendingScreen } from '@/components/pending-screen';
import { useSession } from '@/lib/session';

/** CTA-07 vive aquí hasta que el módulo 10 programe "Ajustes". */
export default function PerfilScreen() {
  const { user, signOut } = useSession();
  return (
    <PendingScreen
      title="Perfil"
      description={`Entraste como ${user?.email}. Aquí estarán tus datos, tus publicaciones y los ajustes.`}>
      <Button
        label="Cerrar sesión"
        variant="suave"
        icon={<Icon name="salir" />}
        onPress={signOut}
      />
    </PendingScreen>
  );
}
