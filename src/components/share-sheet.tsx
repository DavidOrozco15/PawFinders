import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { Sheet } from '@/components/sheet';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import type { Post } from '@/lib/posts';
import { copyLink, shareOnWhatsApp, shareWithOtherApps } from '@/lib/share';
import { useAction } from '@/lib/use-action';

type ShareSheetProps = { post: Post; visible: boolean; onClose: () => void };

/** CON-07: maneras de compartir una publicación. */
export function ShareSheet({ visible, onClose, ...props }: ShareSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} closeLabel="Cerrar sin compartir">
      <ShareContent onClose={onClose} {...props} />
    </Sheet>
  );
}

function ShareContent({ post, onClose }: Omit<ShareSheetProps, 'visible'>) {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [copied, setCopied] = useState(false);
  return (
    <>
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
      <Tip icon="escudo" color={colors.blanco}>
        Quien abra el enlace verá la foto y la zona, aunque no tenga cuenta. Nunca verá teléfonos.
      </Tip>
      <Button label="Cerrar" variant="texto" onPress={onClose} />
    </>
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
    <Press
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
    </Press>
  );
}

const styles = StyleSheet.create({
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
});
