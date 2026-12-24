import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { PermissionPoints } from '@/components/permission-card';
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <SharePhoneContent onClose={onClose} {...props} />
    </Modal>
  );
}

function SharePhoneContent({
  who,
  permission,
  onShare,
  onClose,
}: Omit<SharePhoneSheetProps, 'visible'>) {
  const insets = useSafeAreaInsets();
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
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar sin compartir"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View style={styles.sheet}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.md }]}>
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
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(18,48,46,0.5)' },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: colors.hueso,
  },
  content: { padding: spacing.md, paddingTop: spacing.lg, gap: 14 },
  title: { fontFamily: fonts.titulo, fontSize: 27, lineHeight: 31, color: colors.tinta },
  phone: { fontFamily: fonts.titulo, fontSize: 32, color: colors.verdeProfundo },
  points: { padding: spacing.md, borderRadius: radius.bloque, backgroundColor: colors.blanco },
  buttons: { marginTop: spacing.xs, gap: 10 },
});
