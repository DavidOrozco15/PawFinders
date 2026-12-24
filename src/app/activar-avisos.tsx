import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon, type IconName } from '@/components/icon';
import { colors, fonts, spacing } from '@/constants/theme';
import { askForPush, isPushAvailable } from '@/lib/push';
import { useAction } from '@/lib/use-action';
import { usePushPermission } from '@/lib/use-push';

/** EST-01: explica para qué son las notificaciones antes de que el teléfono las pida. */
export default function ActivarAvisosScreen() {
  const router = useRouter();
  const { permission, refresh } = usePushPermission();
  const { busy, error, run } = useAction();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/avisos'));

  // Con el permiso dado, aquí o en los ajustes del teléfono, sigue elegir qué avisos recibir.
  useEffect(() => {
    if (permission === 'activo') router.replace('/ajustar-avisos');
  }, [permission, router]);

  if (permission === 'negado') {
    return (
      <AccountScreen
        back={{ onPress: close }}
        footer={
          <>
            <Button label="Abrir ajustes" onPress={() => Linking.openSettings()} />
            <Button label="Ahora no" variant="texto" onPress={close} />
          </>
        }>
        <Hero icon="avisos" title="Los avisos están apagados" color={colors.errorClaro}>
          Para recibirlos, abre los ajustes del teléfono, entra a Notificaciones y actívalas para
          PawFinders. Mientras tanto, todo queda en la pestaña Avisos.
        </Hero>
      </AccountScreen>
    );
  }

  return (
    <AccountScreen
      back={{ onPress: close }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button
            label="Activar avisos"
            icon={<Icon name="avisos" color={colors.blanco} />}
            disabled={!isPushAvailable}
            loading={busy}
            onPress={() =>
              run(async () => {
                await askForPush();
                refresh();
              })
            }
          />
          <Button label="Ahora no" variant="texto" onPress={close} />
        </>
      }>
      <Hero icon="avisos" title="Entérate a tiempo" color={colors.amarillo}>
        {isPushAvailable
          ? 'Puedes elegir la distancia, las especies y un horario de silencio.'
          : 'Expo Go y el navegador no reciben notificaciones. Abre la app instalada en tu teléfono.'}
      </Hero>
      <View style={styles.reasons}>
        <Reason icon="huella" text="Si alguien encuentra a la tuya" />
        <Reason icon="marcador" text="Si se pierde una cerca de ti" />
      </View>
    </AccountScreen>
  );
}

function Reason({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.reason}>
      <Icon name={icon} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  reasons: { gap: spacing.sm },
  reason: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: 24,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: { flex: 1, fontFamily: fonts.textoFuerte, fontSize: 17, color: colors.tinta },
});
