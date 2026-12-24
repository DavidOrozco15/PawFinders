import { useEffect, useState } from 'react';
import { AppState, Linking, Modal } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { colors } from '@/constants/theme';
import { askForLocation, isLocationAllowed } from '@/lib/location';

type LocationSheetProps = {
  visible: boolean;
  /** Para qué se pide: marcar el lugar de un reporte o ver los que están cerca. */
  reason?: LocationReason;
  onClose: () => void;
  onAllowed: () => void;
};

const texts = {
  marcar: {
    title: 'Lleva el mapa hasta donde estás',
    text: 'Usamos tu ubicación para abrir el mapa cerca de ti y escribir el nombre del barrio. Solo la leemos cuando tú lo pides. En el reporte queda el lugar que marques.',
    denied:
      'No hace falta para publicar: mueve el mapa con el dedo hasta el lugar. Si prefieres usar tu ubicación, actívala en los ajustes del teléfono y vuelve aquí.',
    skip: 'Marcar el lugar a mano',
  },
  aviso: {
    title: 'Lleva el mapa hasta donde estás',
    text: 'Usamos tu ubicación para decirle al dueño dónde está su mascota. Solo el dueño ve el lugar de tu aviso.',
    denied:
      'No hace falta para avisar: mueve el mapa con el dedo hasta el lugar. Si prefieres usar tu ubicación, actívala en los ajustes del teléfono y vuelve aquí.',
    skip: 'Marcar el lugar a mano',
  },
  pista: {
    title: 'Lleva el mapa hasta donde estás',
    text: 'Usamos tu ubicación para abrir el mapa cerca de ti. Solo la leemos cuando tú lo pides. El dueño ve el lugar que marques, sin tu nombre.',
    denied:
      'No hace falta para enviar la pista: mueve el mapa con el dedo hasta el lugar. Si prefieres usar tu ubicación, actívala en los ajustes del teléfono y vuelve aquí.',
    skip: 'Marcar el lugar a mano',
  },
  zona: {
    title: 'Entérate de las que se pierden cerca',
    text: 'Usamos tu ubicación para saber cuáles se pierden cerca de donde estés. Solo la leemos con la app abierta.',
    denied:
      'También puedes elegir una zona fija en el mapa. Si prefieres usar tu ubicación, actívala en los ajustes del teléfono y vuelve aquí.',
    skip: 'Elegir una zona fija',
  },
  cerca: {
    title: 'Mira qué mascotas se perdieron cerca',
    text: 'Usamos tu ubicación para centrar el mapa y medir distancias. Solo la leemos con la app abierta y los demás usuarios no la ven.',
    denied:
      'Puedes ver los reportes de toda la ciudad. Para saber cuáles están cerca, activa la ubicación en los ajustes del teléfono y vuelve aquí.',
    skip: 'Ver toda la ciudad',
  },
} as const;

export type LocationReason = keyof typeof texts;

/**
 * EST-01 y EST-02: explica para qué es la ubicación antes de pedirla y, si se niega, recuerda
 * que la app sirve igual.
 */
export function LocationSheet({
  visible,
  reason = 'marcar',
  onClose,
  onAllowed,
}: LocationSheetProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <LocationSheetContent reason={reason} onClose={onClose} onAllowed={onAllowed} />
    </Modal>
  );
}

function LocationSheetContent({
  reason,
  onClose,
  onAllowed,
}: Required<Omit<LocationSheetProps, 'visible'>>) {
  const { title, text, denied: deniedText, skip } = texts[reason];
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
            <Button label={skip} onPress={onClose} />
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
          {deniedText}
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
      <Hero icon="ubicacion" title={title}>
        {text}
      </Hero>
    </AccountScreen>
  );
}
