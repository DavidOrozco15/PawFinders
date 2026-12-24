import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { FieldError } from '@/components/field-error';
import { KmSlider } from '@/components/km-slider';
import { LoadState } from '@/components/load-state';
import { SwitchRow } from '@/components/switch-row';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import {
  removeAlertZone,
  saveAlertChoices,
  useAlertSettings,
  type AlertChoices,
  type AlertSettings,
} from '@/lib/alert-settings';
import type { Species } from '@/lib/pets';
import { isPushAvailable } from '@/lib/push';
import { useSession } from '@/lib/session';
import { useAction } from '@/lib/use-action';
import { usePushPermission } from '@/lib/use-push';

const speciesOptions: { value: Species; label: string }[] = [
  { value: 'perro', label: 'Perros' },
  { value: 'gato', label: 'Gatos' },
  { value: 'otra', label: 'Otras especies' },
];

/** NOT-03: qué avisos llegan al teléfono. Cada cambio se guarda al tocarlo. */
export default function AjustarAvisosScreen() {
  const router = useRouter();
  const { data: settings, failed } = useAlertSettings();
  const { permission } = usePushPermission();
  return (
    <AccountScreen
      title="Ajustar avisos"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/avisos')) }}>
      {!isPushAvailable ? (
        <Tip icon="alerta">
          Aquí no llegan notificaciones. Para recibirlas, usa la app instalada en tu teléfono. Los
          avisos se ven igual en la pestaña Avisos.
        </Tip>
      ) : permission && permission !== 'activo' ? (
        <View style={[styles.card, styles.off]}>
          <Text style={styles.cardTitle}>Las notificaciones están apagadas en este teléfono</Text>
          <Button label="Activar avisos" onPress={() => router.push('/activar-avisos')} />
        </View>
      ) : null}
      <Tip icon="huella" color={colors.turquesaClaro}>
        <Strong>Siempre te avisamos</Strong> si alguien encuentra a tu mascota, si aparece una
        parecida o si te responden.
      </Tip>
      {settings ? <Choices settings={settings} /> : <LoadState failed={failed} />}
    </AccountScreen>
  );
}

function Choices({ settings }: { settings: AlertSettings }) {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const { busy, error, run } = useAction();
  const { zone, km, species, sightings, reunions, announcements, quiet } = settings;
  const save = (changes: Partial<AlertChoices>) =>
    run(() => saveAlertChoices(uid, settings, changes));

  return (
    <>
      {error ? <FieldError>{error}</FieldError> : null}
      <Card title="Mascotas perdidas cerca">
        <Text style={styles.text}>
          {!zone
            ? 'Dinos cerca de dónde y te avisamos cuando se pierda una.'
            : zone.source === 'ubicacion'
              ? 'Cerca de tu última ubicación. Se actualiza cuando abres la app.'
              : `Cerca de ${zone.place || 'la zona que elegiste'}.`}
        </Text>
        {zone ? (
          <>
            <KmSlider
              label="Mascotas perdidas a"
              value={km}
              onCommit={(next) => save({ km: next })}
            />
            {speciesOptions.map(({ value, label }) => (
              <Checkbox
                key={value}
                label={label}
                checked={species.includes(value)}
                onChange={(checked) => {
                  const next = checked
                    ? [...species, value]
                    : species.filter((item) => item !== value);
                  // Sin ninguna especie no llegaría nada: para eso está "Dejar de avisarme".
                  if (next.length > 0) save({ species: next });
                }}
              />
            ))}
            <Button
              label="Cambiar la zona"
              variant="suave"
              onPress={() => router.push('/zona-avisos')}
            />
            <Button
              label="Dejar de avisarme y borrar la zona"
              variant="texto"
              loading={busy}
              onPress={() => run(() => removeAlertZone(uid, settings))}
            />
          </>
        ) : (
          <Button label="Elegir la zona" onPress={() => router.push('/zona-avisos')} />
        )}
      </Card>
      <Card>
        <SwitchRow
          label="Pistas de mis publicaciones"
          value={sightings}
          onChange={(value) => save({ sightings: value })}
        />
        <SwitchRow
          label="Reencuentros en mi zona"
          detail={zone ? undefined : 'Primero elige la zona'}
          value={reunions && zone !== null}
          disabled={!zone}
          onChange={(value) => save({ reunions: value })}
        />
        <SwitchRow
          label="Eventos, noticias y consejos"
          detail="Si los apagas, los ves igual en Inicio"
          value={announcements}
          onChange={(value) => save({ announcements: value })}
        />
      </Card>
      <Card>
        <SwitchRow
          label="Silencio de 10 p. m. a 6 a. m."
          detail="Lo que pase cerca y los anuncios llegan sin sonido ni vibración. Lo de tu mascota sí suena."
          value={quiet}
          onChange={(value) => save({ quiet: value })}
        />
      </Card>
    </>
  );
}

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      {title ? (
        <Text accessibilityRole="header" style={styles.cardTitle}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
  off: { backgroundColor: colors.amarilloClaro },
  cardTitle: { fontFamily: fonts.titulo, fontSize: 21, lineHeight: 25, color: colors.tinta },
  text: { fontFamily: fonts.texto, fontSize: 16, lineHeight: 22, color: colors.tintaSuave },
});
