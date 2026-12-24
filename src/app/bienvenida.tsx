import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GoogleButton } from '@/components/google-button';
import { IntroSlides } from '@/components/intro-slides';
import { Logo } from '@/components/logo';
import { Tip } from '@/components/tip';
import { colors, fonts, spacing } from '@/constants/theme';
import { useIntro } from '@/lib/intro';
import { useSession } from '@/lib/session';

/** La primera vez, antes de crear la cuenta, unas diapositivas cuentan qué es la app. */
export default function BienvenidaScreen() {
  const { accountDeleted } = useSession();
  const { seen, finish } = useIntro();
  if (seen || accountDeleted) return <Welcome accountDeleted={accountDeleted} />;
  if (seen === null) return <View style={styles.loading} />;
  return <IntroSlides lastLabel="Empezar" onDone={finish} />;
}

function Welcome({ accountDeleted }: { accountDeleted: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <StatusBar style="light" />
      <Animated.View
        entering={FadeInDown.duration(420)}
        style={[styles.brand, { paddingTop: insets.top + spacing.lg }]}>
        <Logo height={200} color={colors.blanco} />
        <Text style={styles.name}>PawFinders</Text>
      </Animated.View>
      <View style={[styles.panel, { paddingBottom: insets.bottom + spacing.lg }]}>
        {accountDeleted ? (
          <Tip icon="listo" color={colors.turquesaClaro}>
            Tu cuenta y tus datos ya se borraron. Puedes volver cuando quieras.
          </Tip>
        ) : null}
        <Text accessibilityRole="header" style={styles.title}>
          Que vuelva a casa
        </Text>
        <Text style={styles.text}>
          Reporta y encuentra mascotas perdidas en Bucaramanga, con ayuda de tus vecinos.
        </Text>
        <GoogleButton />
        <Button label="Crear cuenta" onPress={() => router.push('/registro')} />
        <Button
          label="Ya tengo cuenta"
          variant="suave"
          onPress={() => router.push('/iniciar-sesion')}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.verde },
  root: { backgroundColor: colors.verde },
  content: { flexGrow: 1 },
  brand: {
    flexGrow: 1,
    paddingBottom: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  name: { fontFamily: fonts.titulo, fontSize: 54, lineHeight: 62, color: colors.blanco },
  panel: {
    paddingTop: 28,
    paddingHorizontal: 20,
    gap: spacing.sm,
    backgroundColor: colors.hueso,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
  },
  title: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  text: {
    paddingBottom: 10,
    fontFamily: fonts.texto,
    fontSize: 17,
    lineHeight: 24,
    color: colors.tintaSuave,
  },
});
