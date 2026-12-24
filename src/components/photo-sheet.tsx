import { useEffect, useState } from 'react';
import { AppState, Linking, Modal } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { colors } from '@/constants/theme';
import { isCameraAllowed, openPicker, preparePhoto, type PhotoSource } from '@/lib/photos';
import { UserError } from '@/lib/saving';

type PhotoSheetProps = {
  visible: boolean;
  title?: string;
  /** Por qué conviene la foto. */
  reason: string;
  onClose: () => void;
  /** Cuántas fotos se pueden elegir de la galería a la vez. */
  amount?: number;
  onPick: (uris: string[]) => void;
  /** Sin esta función no aparece "Poner de principal". */
  onMakeMain?: () => void;
  /** Sin esta función no aparece "Quitar la foto". */
  onRemove?: () => void;
};

/**
 * EST-01 y EST-02: explica para qué es la foto antes de pedir la cámara y, si se niega,
 * dice qué hacer. Se abre encima del formulario para no perder lo escrito.
 */
export function PhotoSheet({ visible, onClose, ...props }: PhotoSheetProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <PhotoSheetContent onClose={onClose} {...props} />
    </Modal>
  );
}

function PhotoSheetContent({
  title = 'Agrega una foto',
  reason,
  amount = 1,
  onClose,
  onPick,
  onMakeMain,
  onRemove,
}: Omit<PhotoSheetProps, 'visible'>) {
  const [denied, setDenied] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al volver de los ajustes con el permiso dado, se puede tomar la foto.
  useEffect(() => {
    if (!denied) return;
    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active' && (await isCameraAllowed())) setDenied(false);
    });
    return () => subscription.remove();
  }, [denied]);

  const pick = async (source: PhotoSource) => {
    setError(null);
    try {
      const picked = await openPicker(source, amount);
      if (picked === 'sin-permiso') {
        setDenied(true);
        return;
      }
      if (!picked) return;
      setPreparing(true);
      // De a una: varias fotos grandes a la vez pueden llenar la memoria de un teléfono sencillo.
      const uris: string[] = [];
      for (const uri of picked.uris) uris.push(await preparePhoto(uri));
      onPick(uris);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof UserError
          ? cause.message
          : source === 'camara'
            ? 'No pudimos abrir la cámara. Elige una foto de la galería.'
            : 'No pudimos abrir la galería. Toma una foto con la cámara.',
      );
      setPreparing(false);
    }
  };

  const galleryButton = (
    <Button
      label="Elegir de la galería"
      variant="suave"
      icon={<Icon name="galeria" />}
      onPress={() => pick('galeria')}
      disabled={preparing}
    />
  );

  if (denied) {
    return (
      <AccountScreen
        back={{ onPress: () => setDenied(false) }}
        footer={
          <>
            {error ? <FieldError>{error}</FieldError> : null}
            <Button
              label="Abrir ajustes"
              onPress={() => {
                Linking.openSettings();
              }}
            />
            {galleryButton}
            <Button label="Volver al formulario" variant="texto" onPress={onClose} />
          </>
        }>
        <Hero icon="camara" title="No tenemos acceso a tu cámara" color={colors.errorClaro}>
          Actívala en los ajustes del teléfono y vuelve aquí, o elige una foto de la galería. Lo que
          ya escribiste sigue en el formulario.
        </Hero>
      </AccountScreen>
    );
  }

  return (
    <AccountScreen
      back={{ onPress: onClose }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button
            label="Tomar una foto"
            icon={<Icon name="camara" color={colors.blanco} />}
            onPress={() => pick('camara')}
            loading={preparing}
          />
          {galleryButton}
          {onMakeMain ? (
            <Button
              label="Poner de principal"
              variant="suave"
              icon={<Icon name="listo" />}
              onPress={() => {
                onMakeMain();
                onClose();
              }}
              disabled={preparing}
            />
          ) : null}
          {onRemove ? (
            <Button
              label="Quitar la foto"
              variant="peligro"
              onPress={() => {
                onRemove();
                onClose();
              }}
            />
          ) : (
            <Button label="Ahora no" variant="texto" onPress={onClose} />
          )}
        </>
      }>
      <Hero icon="camara" title={title}>
        {reason} {amount > 1 ? 'Solo usamos las que tú elijas.' : 'Solo usamos la que tú elijas.'}
      </Hero>
    </AccountScreen>
  );
}
