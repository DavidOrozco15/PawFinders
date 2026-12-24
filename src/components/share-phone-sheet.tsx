import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { PermissionPoints } from '@/components/permission-card';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getPermissionText, type Permission } from '@/lib/permission';
import type { SharedPhone } from '@/lib/phone-share';
import { useProfile } from '@/lib/profile';
import { useAction } from '@/lib/use-action';
import { cleanPhone, formatPhone, getPhoneError } from '@/lib/validation';

type SharePhoneSheetProps = {
  visible: boolean;
  /** Quién lo recibe, para usarlo dentro de una frase. */
  who: string;
  /** Lo que la persona acepta al confirmar. */
  permission: Permission;
  /** Guarda el número. `name` es el nombre de quien lo comparte. */
  onShare: (phone: SharedPhone, name: string) => Promise<void>;
  onClose: () => void;
};

/** CON-05 y PRI-02: dice quién verá el número y espera la confirmación. */
export function SharePhoneSheet({ visible, onClose, ...props }: SharePhoneSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} closeLabel="Cerrar sin compartir">
      <SharePhoneContent onClose={onClose} {...props} />
    </Sheet>
  );
}

function SharePhoneContent({
  who,
  permission,
  onShare,
  onClose,
}: Omit<SharePhoneSheetProps, 'visible'>) {
  const { data: profile } = useProfile();
  const { busy, error, run } = useAction();
  const [typed, setTyped] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const saved = profile?.phone ?? '';
  const phone = saved || cleanPhone(typed);
  const phoneError = phone ? getPhoneError(phone) : 'Escribe tu teléfono';

  const share = async () => {
    setSubmitted(true);
    if (phoneError) return;
    const done = await run(() =>
      onShare({ phone, text: getPermissionText(permission) }, (profile?.name ?? '').trim()),
    );
    if (done) onClose();
  };

  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>
        ¿Compartir tu número con {who}?
      </Text>
      {saved ? (
        <Text style={styles.phone}>{formatPhone(saved)}</Text>
      ) : (
        <TextField
          label="Tu teléfono"
          value={typed}
          onChangeText={setTyped}
          maxLength={20}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder="300 555 0142"
          error={submitted ? phoneError : null}
        />
      )}
      <View style={styles.points}>
        <PermissionPoints points={permission.points} />
      </View>
      <View style={styles.buttons}>
        {error ? <FieldError>{error}</FieldError> : null}
        <Button label={`Compartir con ${who}`} onPress={share} loading={busy} />
        <Button label="Ahora no" variant="texto" onPress={onClose} disabled={busy} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.titulo, fontSize: 27, lineHeight: 31, color: colors.tinta },
  phone: { fontFamily: fonts.titulo, fontSize: 32, color: colors.verdeProfundo },
  points: { padding: spacing.md, borderRadius: radius.bloque, backgroundColor: colors.blanco },
  buttons: { marginTop: spacing.xs, gap: 10 },
});
