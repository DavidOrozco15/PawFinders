import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { FieldError } from '@/components/field-error';
import { GoogleSheet } from '@/components/google-sheet';
import { TextField } from '@/components/text-field';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { eraseAccount, type Proof } from '@/lib/account';
import { useSession } from '@/lib/session';
import { useAction } from '@/lib/use-action';

/** PER-04. Retirar el permiso de datos también llega aquí, con `motivo=permiso`. */
export default function BorrarCuentaScreen() {
  const router = useRouter();
  const { motivo } = useLocalSearchParams<{ motivo?: string }>();
  const { user, leaveAfter } = useSession();
  const { busy, error, run } = useAction();
  const [accepted, setAccepted] = useState(false);
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const google = user?.google ?? false;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const erase = async (proof: Proof) => {
    if (!user) return;
    // Al terminar, la sesión se cierra y la app vuelve sola a la bienvenida.
    await run(() => leaveAfter(() => eraseAccount(user.uid, proof)));
  };

  const submit = async () => {
    setSubmitted(true);
    if (!accepted) return;
    if (google) setChoosing(true);
    else if (password) await erase({ password });
  };

  return (
    <AccountScreen
      title="Borrar mi cuenta"
      back={busy ? undefined : { onPress: close }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Borrar mi cuenta" variant="alerta" loading={busy} onPress={submit} />
          <Button label="Conservar mi cuenta" variant="texto" disabled={busy} onPress={close} />
        </>
      }>
      {motivo === 'permiso' ? (
        <Tip icon="escudo">
          Sin tu permiso no podemos guardar tu correo ni tus publicaciones, y la app no puede
          funcionar. Por eso, retirarlo borra tu cuenta.
        </Tip>
      ) : null}
      <View style={styles.box}>
        <Text accessibilityRole="header" style={styles.title}>
          Esto no se puede deshacer
        </Text>
        <Text style={styles.text}>
          <Strong>Se borra: </Strong>tu perfil, tus mascotas, tus publicaciones, tus fotos y los
          avisos, pistas y reclamos que enviaste o recibiste.
        </Text>
        <Text style={styles.text}>
          <Strong>Se guarda: </Strong>solo la prueba de los permisos que diste, como pide la ley, y
          los reportes de abuso. No llevan tu nombre, tu correo ni tu teléfono.
        </Text>
      </View>
      <View>
        <Checkbox
          label="Entiendo que voy a perder mi cuenta y mis datos"
          checked={accepted}
          onChange={setAccepted}
        />
        {submitted && !accepted ? <FieldError>Marca la casilla para seguir</FieldError> : null}
      </View>
      {google ? (
        <>
          <Tip icon="candado" color={colors.turquesaClaro}>
            Para confirmar que eres tú, te pediremos elegir tu cuenta de Google: {user?.email}.
          </Tip>
          <GoogleSheet
            visible={choosing}
            onClose={() => setChoosing(false)}
            onToken={(googleToken) => {
              setChoosing(false);
              erase({ googleToken });
            }}
          />
        </>
      ) : (
        <TextField
          label="Escribe tu contraseña para confirmar"
          password
          value={password}
          onChangeText={setPassword}
          editable={!busy}
          autoComplete="current-password"
          textContentType="password"
          error={submitted && !password ? 'Escribe tu contraseña' : null}
        />
      )}
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.errorClaro,
  },
  title: { fontFamily: fonts.titulo, fontSize: 24, lineHeight: 29, color: colors.errorOscuro },
  text: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 23, color: colors.tinta },
});
