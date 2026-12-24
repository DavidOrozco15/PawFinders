import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts, radius, spacing } from '@/constants/theme';

type AccountScreenProps = {
  title?: string;
  back?: { label?: string; onPress: () => void };
  children: ReactNode;
  /** Botones al final de la pantalla. */
  footer?: ReactNode;
};

/** Marco de las pantallas de cuenta: encabezado, contenido y botones abajo. */
export function AccountScreen({ title, back, children, footer }: AccountScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.md },
        ]}>
        <View style={styles.header}>
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={back.label ?? 'Volver'}
              onPress={back.onPress}
              style={styles.back}>
              <Icon name="volver" />
            </Pressable>
          ) : null}
          {title ? (
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          ) : null}
        </View>
        <View style={styles.body}>{children}</View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Mensaje grande con ícono: "Confirma tu correo", "Revisa tu correo". */
export function Hero({ icon, title, children }: HeroProps) {
  return (
    <>
      <Animated.View entering={FadeInDown.duration(340)} style={styles.hero}>
        <Icon name={icon} size={96} strokeWidth={1.6} />
      </Animated.View>
      <Text accessibilityRole="header" style={styles.heroTitle}>
        {title}
      </Text>
      <Text style={styles.heroText}>{children}</Text>
    </>
  );
}

type HeroProps = { icon: IconName; title: string; children: ReactNode };

/** Parte destacada de un texto, como el correo de la persona. */
export function Strong({ children }: { children: ReactNode }) {
  return <Text style={styles.strong}>{children}</Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.hueso },
  content: { flexGrow: 1, paddingHorizontal: spacing.md },
  header: {
    minHeight: 48,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  back: {
    width: 48,
    height: 48,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontFamily: fonts.titulo, fontSize: 23, color: colors.tinta },
  body: { gap: 20 },
  footer: { marginTop: 'auto', paddingTop: spacing.lg, gap: 10 },
  hero: {
    height: 260,
    borderRadius: 32,
    backgroundColor: colors.turquesa,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  heroText: {
    fontFamily: fonts.texto,
    fontSize: 17,
    lineHeight: 24,
    color: colors.tintaSuave,
  },
  strong: { fontFamily: fonts.textoFuerte, color: colors.tinta },
});
