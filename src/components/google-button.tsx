import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { FieldError } from '@/components/field-error';
import { GoogleLogo } from '@/components/google-logo';
import { GoogleSheet } from '@/components/google-sheet';
import { colors, fonts, spacing } from '@/constants/theme';
import { getAuthErrorMessage } from '@/lib/auth-errors';
import { googleAvailable } from '@/lib/google';
import { useSession } from '@/lib/session';

const LABEL = 'Continuar con Google';

type GoogleButtonProps = {
  /** Separa el botón de un formulario con correo y contraseña. */
  divider?: boolean;
};

/** Crea la cuenta o entra a la que ya existe: con Google es el mismo paso. */
export function GoogleButton({ divider = false }: GoogleButtonProps) {
  const { signInWithGoogle } = useSession();
  const [choosing, setChoosing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!googleAvailable) return null;

  const enter = async (token: string) => {
    setChoosing(false);
    setError(null);
    setLoading(true);
    try {
      // Al entrar, la app cambia sola de pantalla.
      await signInWithGoogle(token);
    } catch (cause) {
      setError(getAuthErrorMessage(cause));
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={LABEL}
        accessibilityState={{ disabled: loading, busy: loading }}
        disabled={loading}
        onPress={() => setChoosing(true)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        {loading ? (
          <ActivityIndicator color={colors.tinta} />
        ) : (
          <>
            <GoogleLogo />
            <Text style={styles.label}>{LABEL}</Text>
          </>
        )}
      </Pressable>
      {error ? <FieldError>{error}</FieldError> : null}
      {divider ? (
        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.dividerText}>o con tu correo</Text>
          <View style={styles.line} />
        </View>
      ) : null}
      <GoogleSheet visible={choosing} onClose={() => setChoosing(false)} onToken={enter} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  button: {
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: colors.bordeCampo,
    borderRadius: 28,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  label: { fontFamily: fonts.textoFuerte, fontSize: 17, color: colors.tinta },
  divider: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flex: 1, height: 1.5, backgroundColor: colors.borde },
  dividerText: { fontFamily: fonts.textoSemi, fontSize: 15, color: colors.tintaSuave },
});
