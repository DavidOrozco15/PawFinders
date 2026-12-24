import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { enterFromBottom } from '@/lib/motion';

type AccountScreenProps = {
  title?: string;
  /** `cerrar` muestra una equis en lugar de la flecha. */
  back?: { label?: string; cerrar?: boolean; onPress: () => void };
  /** Paso actual de un formulario, por ejemplo 1 de 3. */
  step?: { current: number; total: number };
  /** Botón a la derecha del título. */
  action?: { icon: IconName; label: string; onPress: () => void };
  children: ReactNode;
  /** Botones al final de la pantalla. */
  footer?: ReactNode;
};

/** Marco de las pantallas de cuenta, perfil, mascotas y publicaciones: encabezado, contenido y botones abajo. */
export function AccountScreen({ title, back, step, action, children, footer }: AccountScreenProps) {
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
            <Press
              accessibilityRole="button"
              accessibilityLabel={back.label ?? (back.cerrar ? 'Cerrar' : 'Volver')}
              onPress={back.onPress}
              style={styles.headerButton}>
              <Icon name={back.cerrar ? 'equis' : 'volver'} />
            </Press>
          ) : null}
          {title ? (
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          ) : null}
          {step ? (
            <Text style={styles.stepText}>
              {step.current} de {step.total}
            </Text>
          ) : null}
          {action ? (
            <Press
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={action.onPress}
              style={styles.headerButton}>
              <Icon name={action.icon} />
            </Press>
          ) : null}
        </View>
        {step ? (
          <View style={styles.steps}>
            {Array.from({ length: step.total }, (_, index) => (
              <View key={index} style={[styles.step, index < step.current && styles.stepDone]} />
            ))}
          </View>
        ) : null}
        <View style={styles.body}>{children}</View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Mensaje grande con ícono: "Confirma tu correo", "Revisa tu correo". */
export function Hero({ icon, title, color = colors.turquesa, children }: HeroProps) {
  return (
    <>
      <Animated.View entering={enterFromBottom} style={[styles.hero, { backgroundColor: color }]}>
        <Icon name={icon} size={96} strokeWidth={1.6} />
      </Animated.View>
      <View style={styles.heroTexts}>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          {title}
        </Text>
        <Text style={styles.heroText}>{children}</Text>
      </View>
    </>
  );
}

type HeroProps = { icon: IconName; title: string; color?: string; children: ReactNode };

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
  headerButton: {
    width: 48,
    height: 48,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontFamily: fonts.titulo, fontSize: 23, color: colors.tinta },
  stepText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tintaSuave },
  steps: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.md },
  step: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.borde },
  stepDone: { backgroundColor: colors.verdeProfundo },
  body: { gap: 20 },
  footer: { marginTop: 'auto', paddingTop: spacing.lg, gap: 10 },
  hero: {
    height: 260,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTexts: { gap: spacing.sm },
  heroTitle: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  heroText: {
    fontFamily: fonts.texto,
    fontSize: 17,
    lineHeight: 24,
    color: colors.tintaSuave,
  },
  strong: { fontFamily: fonts.textoFuerte, color: colors.tinta },
});
