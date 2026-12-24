import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Checkbox } from '@/components/checkbox';
import { TextField } from '@/components/text-field';
import { colors, radius, spacing } from '@/constants/theme';
import type { SharedPhone } from '@/lib/phone-share';
import { useProfile } from '@/lib/profile';
import { cleanPhone, formatPhone, getPhoneError } from '@/lib/validation';

export type PhoneDraft = { phone: string; shares: boolean };

export const emptyPhone: PhoneDraft = { phone: '', shares: false };

/** Sin la casilla marcada no se envía ningún teléfono, y con ella hace falta uno válido. */
export function getPhoneDraftError({ phone, shares }: PhoneDraft): string | null {
  if (!phone.trim()) return shares ? 'Escribe tu teléfono o quita la marca de la casilla' : null;
  return (
    getPhoneError(phone) ??
    (shares ? null : 'Marca la casilla para compartirlo, o borra el teléfono')
  );
}

/** `text` es lo que la persona aceptó en la casilla. */
export const toSharedPhone = ({ phone, shares }: PhoneDraft, text: string): SharedPhone | null =>
  shares ? { phone: cleanPhone(phone), text } : null;

type PhoneConsentProps = {
  value: PhoneDraft;
  onChange: (value: PhoneDraft) => void;
  text: string;
  showError: boolean;
};

/** PRI-02: teléfono opcional con su autorización, que empieza sin marcar. */
export function PhoneConsent({ value, onChange, text, showError }: PhoneConsentProps) {
  const router = useRouter();
  const { data: profile } = useProfile();
  return (
    <View style={styles.box}>
      <TextField
        label="Tu teléfono (opcional)"
        value={value.phone}
        onChangeText={(phone) => onChange({ ...value, phone })}
        maxLength={20}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        placeholder="300 555 0142"
        error={showError ? getPhoneDraftError(value) : null}
      />
      <Checkbox
        label={text}
        checked={value.shares}
        onChange={(shares) =>
          onChange({
            shares,
            // Al autorizarlo, trae el número del perfil para no escribirlo otra vez.
            phone: shares && !value.phone.trim() ? formatPhone(profile?.phone ?? '') : value.phone,
          })
        }
        link={{ label: 'Política de datos', onPress: () => router.push('/politica') }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: spacing.md,
    gap: 14,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
});
