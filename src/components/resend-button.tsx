import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { colors, fonts } from '@/constants/theme';
import { getAuthErrorMessage } from '@/lib/auth-errors';

/** "Enviar otro enlace", con el resultado encima del botón. */
export function ResendButton({ onSend }: { onSend: () => Promise<void> }) {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setSent(false);
    setError(null);
    setLoading(true);
    try {
      await onSend();
      setSent(true);
    } catch (cause) {
      setError(getAuthErrorMessage(cause));
    }
    setLoading(false);
  };

  return (
    <>
      {error ? <FieldError>{error}</FieldError> : null}
      {sent ? (
        <Text accessibilityLiveRegion="polite" style={styles.sent}>
          Listo, enviamos otro enlace. Usa el más reciente.
        </Text>
      ) : null}
      <Button label="Enviar otro enlace" variant="texto" onPress={send} loading={loading} />
    </>
  );
}

const styles = StyleSheet.create({
  sent: {
    fontFamily: fonts.textoFuerte,
    fontSize: 14,
    lineHeight: 19,
    textAlign: 'center',
    color: colors.verdeProfundo,
  },
});
