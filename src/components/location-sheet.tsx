import { useEffect, useState } from 'react';
import { AppState, Linking, Modal } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { colors } from '@/constants/theme';
import { askForLocation, isLocationAllowed } from '@/lib/location';

type LocationSheetProps = { visible: boolean; onClose: () => void; onAllowed: () => void };

/**
 * EST-01 y EST-02: explica para qué es la ubicación antes de pedirla y, si se niega, recuerda
 * que el lugar también se marca a mano.
 */
export function LocationSheet({ visible, onClose, onAllowed }: LocationSheetProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <LocationSheetContent onClose={onClose} onAllowed={onAllowed} />
    </Modal>
  );
}

function LocationSheetContent({ onClose, onAllowed }: Omit<LocationSheetProps, 'visible'>) {
  const [denied, setDenied] = useState(false);

  // Al volver de los ajustes con el permiso dado, sigue sin otro toque.
  useEffect(() => {
    if (!denied) return;
    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active' && (await isLocationAllowed())) onAllowed();
    });
    return () => subscription.remove();
  }, [denied, onAllowed]);

  if (denied) {
    return (
      <AccountScreen
        back={{ onPress: onClose }}
        footer={
          <>
            <Button label="Marcar el lugar a mano" onPress={onClose} />
            <Button
              label="Abrir ajustes"
              variant="suave"
              onPress={() => {
                Linking.openSettings();
              }}
            />
          </>
        }>
        <Hero icon="ubicacion" title="No sabemos dónde estás" color={colors.errorClaro}>
          No hace falta para publicar: mueve el mapa con el dedo hasta el lugar. Si prefieres usar
          tu ubicación, actívala en los ajustes del teléfono y vuelve aquí.
        </Hero>
      </AccountScreen>
    );
  }

  return (
    <AccountScreen
      back={{ onPress: onClose }}
      footer={
        <>
          <Button
            label="Permitir ubicación"
            icon={<Icon name="ubicacion" color={colors.blanco} />}
            onPress={async () => {
              if (await askForLocation()) onAllowed();
              else setDenied(true);
            }}
          />
          <Button label="Ahora no" variant="texto" onPress={onClose} />
        </>
      }>
      <Hero icon="ubicacion" title="Lleva el mapa hasta donde estás">
        Usamos tu ubicación para abrir el mapa cerca de ti y escribir el nombre del barrio. Solo la
        leemos cuando tú lo pides. En el reporte queda el lugar que marques.
      </Hero>
    </AccountScreen>
  );
}
