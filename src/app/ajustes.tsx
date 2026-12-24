import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Row, RowGroup } from '@/components/row';
import { useBlocks } from '@/lib/blocks';
import { isLocationAllowed } from '@/lib/location';
import { useSession } from '@/lib/session';

/** Permiso de ubicación, al día también al volver de los ajustes del teléfono. `null` si no se sabe. */
function useLocationPermission() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    const check = () => {
      isLocationAllowed().then(setAllowed, () => {});
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);
  return allowed;
}

/** CTA-07 y EST-02: lo que se puede cambiar de la app y de sus permisos. */
export default function AjustesScreen() {
  const router = useRouter();
  const { signOut } = useSession();
  const { data: blocks, failed } = useBlocks();
  const allowed = useLocationPermission();
  return (
    <AccountScreen
      title="Ajustes"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/perfil')) }}
      footer={
        <Button
          label="Cerrar sesión"
          variant="suave"
          icon={<Icon name="salir" />}
          onPress={signOut}
        />
      }>
      <RowGroup>
        <Row
          icon="avisos"
          label="Avisos"
          detail="Distancia, especies y horario"
          onPress={() => router.push('/ajustar-avisos')}
        />
        <Row
          icon="ubicacion"
          label="Ubicación"
          detail={
            allowed === null
              ? 'Permiso del teléfono'
              : allowed
                ? 'Solo mientras usas la app. Se cambia en el teléfono'
                : 'Apagada. La app funciona igual: marcas los lugares a mano'
          }
          onPress={() => {
            Linking.openSettings();
          }}
        />
        <Row
          icon="prohibido"
          label="Personas bloqueadas"
          detail={
            blocks
              ? blocks.length === 0
                ? 'Ninguna'
                : String(blocks.length)
              : failed
                ? 'Sin conexión'
                : undefined
          }
          onPress={() => router.push('/bloqueadas')}
        />
      </RowGroup>
      <RowGroup>
        <Row
          icon="escudo"
          label="Mis datos"
          detail="Ver, corregir o borrar"
          onPress={() => router.push('/mis-datos')}
        />
        <Row
          icon="lista"
          label="Normas y términos"
          detail="Leer otra vez"
          onPress={() => router.push('/terminos')}
        />
        <Row
          icon="candado"
          label="Política de datos"
          detail="Borrador"
          onPress={() => router.push('/politica')}
        />
      </RowGroup>
    </AccountScreen>
  );
}
