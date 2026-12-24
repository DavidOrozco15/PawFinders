import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon, type IconName } from '@/components/icon';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import type { Post } from '@/lib/posts';
import { copyLink, shareOnWhatsApp, shareWithOtherApps } from '@/lib/share';
import { useAction } from '@/lib/use-action';

type ShareSheetProps = { post: Post; visible: boolean; onClose: () => void };

/** CON-07: maneras de compartir una publicación. */
export function ShareSheet({ visible, onClose, ...props }: ShareSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <ShareContent onClose={onClose} {...props} />
    </Modal>
  );
}

function ShareContent({ post, onClose }: Omit<ShareSheetProps, 'visible'>) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { busy, error, run } = useAction();
  const [copied, setCopied] = useState(false);
  return (
    <View style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar sin compartir"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View style={styles.sheet}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.md }]}>
          <Text accessibilityRole="header" style={styles.title}>
            {post.name ? `Compartir a ${post.name}` : 'Compartir publicación'}
          </Text>
          <View style={styles.row}>
            <Option
              icon="mensaje"
              label="WhatsApp"
              disabled={busy}
              onPress={() => run(() => shareOnWhatsApp(post))}
            />
            <Option
              icon="compartir"
              label="Más apps"
              disabled={busy}
              onPress={() => run(() => shareWithOtherApps(post))}
            />
          </View>
          <View style={styles.row}>
            <Option
              icon="cartel"
              label="Cartel con código QR"
              yellow
              onPress={() => {
                onClose();
                router.push({ pathname: '/publicacion/[id]/cartel', params: { id: post.id } });
              }}
            />
            <Option
              icon={copied ? 'listo' : 'lista'}
              label={copied ? 'Enlace copiado' : 'Copiar enlace'}
              yellow
              disabled={busy}
              onPress={async () => setCopied(await run(() => copyLink(post)))}
            />
          </View>
          {error ? <FieldError>{error}</FieldError> : null}
          <Text style={styles.text}>
            Quien abra el enlace verá la foto y la zona, aunque no tenga cuenta. Nunca verá
            teléfonos.
          </Text>
          <Button label="Cerrar" variant="texto" onPress={onClose} />
        </ScrollView>
      </View>
    </View>
  );
}

type OptionProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  yellow?: boolean;
  disabled?: boolean;
};

function Option({ icon, label, onPress, yellow = false, disabled = false }: OptionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.option}>
      <View style={[styles.icon, yellow && styles.yellow]}>
        <Icon name={icon} />
      </View>
      <Text style={styles.optionText}>{label}</Text>
    </Pressable>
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
  row: { flexDirection: 'row', gap: spacing.sm },
  option: {
    flex: 1,
    minHeight: 112,
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    justifyContent: 'space-between',
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yellow: { backgroundColor: colors.amarilloClaro },
  optionText: { fontFamily: fonts.titulo, fontSize: 18, lineHeight: 21, color: colors.tinta },
  text: { fontFamily: fonts.texto, fontSize: 15, lineHeight: 21, color: colors.tintaSuave },
});
