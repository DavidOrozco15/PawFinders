import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Checkbox } from '@/components/checkbox';
import { PermissionPoints } from '@/components/permission-card';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getPermissionText, type Permission } from '@/lib/permission';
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

/** `permission` es lo que la persona aceptó en la casilla. */
export const toSharedPhone = (
  { phone, shares }: PhoneDraft,
  permission: Permission,
): SharedPhone | null =>
  shares ? { phone: cleanPhone(phone), text: getPermissionText(permission) } : null;

type PhoneConsentProps = {
  value: PhoneDraft;
  onChange: (value: PhoneDraft) => void;
  permission: Permission;
  showError: boolean;
};

/** PRI-02: teléfono opcional con su autorización, que empieza sin marcar. */
export function PhoneConsent({ value, onChange, permission, showError }: PhoneConsentProps) {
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
      <PermissionPoints points={permission.points} />
      <View style={styles.accept}>
        <Checkbox
          label={permission.label}
          checked={value.shares}
          onChange={(shares) =>
            onChange({
              shares,
              // Al autorizarlo, trae el número del perfil para no escribirlo otra vez.
              phone:
                shares && !value.phone.trim() ? formatPhone(profile?.phone ?? '') : value.phone,
            })
          }
        />
      </View>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push('/politica')}
        style={styles.link}>
        <Text style={styles.linkText}>Leer la política de datos</Text>
      </Pressable>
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
  accept: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 20,
    backgroundColor: colors.turquesaClaro,
  },
  link: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', marginVertical: -10 },
  linkText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.verdeProfundo },
});
