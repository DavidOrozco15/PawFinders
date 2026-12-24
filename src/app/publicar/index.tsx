import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Icon, type IconName } from '@/components/icon';
import { colors, fonts, radius, spacing } from '@/constants/theme';

/** PUB-01: qué se reporta. "Está conmigo" llega con el módulo 8. */
export default function PublicarScreen() {
  const router = useRouter();
  return (
    <AccountScreen
      title="¿Qué quieres reportar?"
      back={{
        cerrar: true,
        onPress: () => (router.canGoBack() ? router.back() : router.replace('/')),
      }}>
      <View style={styles.grid}>
        <Option
          href="/publicar/mascota"
          icon="alerta"
          title="Perdí mi mascota"
          text="La publicamos para que otras personas te ayuden a buscarla."
          color={colors.amarillo}
          style={styles.main}
        />
        <View style={styles.row}>
          <Option
            href={{ pathname: '/buscar', params: { para: 'vi' } }}
            icon="ojo"
            title="La vi pasar"
            text="Busca su reporte y dile a su familia dónde y cuándo."
            color={colors.turquesaClaro}
          />
          <Option
            icon="corazon"
            title="Está conmigo"
            text="Buscamos a su familia."
            color={colors.turquesaClaro}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/ayuda')}
          style={styles.help}>
          <View style={[styles.icon, { backgroundColor: colors.turquesaClaro }]}>
            <Icon name="ayuda" />
          </View>
          <View style={styles.helpText}>
            <Text style={styles.helpTitle}>¿Está herida o en peligro?</Text>
            <Text style={styles.text}>Mira a quién llamar</Text>
          </View>
          <Icon name="flecha" size={20} />
        </Pressable>
      </View>
    </AccountScreen>
  );
}

type OptionProps = {
  /** Sin destino, la opción aparece como "Muy pronto". */
  href?: Href;
  icon: IconName;
  title: string;
  text: string;
  color: string;
  style?: ViewStyle;
};

function Option({ href, icon, title, text, color, style }: OptionProps) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={href ? title : `${title}. Muy pronto`}
      accessibilityState={{ disabled: !href }}
      disabled={!href}
      onPress={() => href && router.push(href)}
      style={[styles.option, { backgroundColor: color }, style]}>
      <View style={styles.optionTop}>
        <View style={styles.icon}>
          <Icon name={icon} />
        </View>
        {href ? null : <Text style={styles.soon}>Muy pronto</Text>}
      </View>
      <View style={styles.optionText}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.text}>{text}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  option: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 200,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    justifyContent: 'space-between',
  },
  main: { flexBasis: 'auto', minHeight: 210 },
  optionTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  optionText: { gap: 4 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soon: { flex: 1, fontFamily: fonts.textoFuerte, fontSize: 14, color: colors.tinta },
  title: { fontFamily: fonts.titulo, fontSize: 22, lineHeight: 26, color: colors.tinta },
  text: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tinta },
  help: {
    minHeight: 72,
    padding: spacing.md,
    gap: 14,
    borderRadius: 24,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  helpText: { flex: 1 },
  helpTitle: { fontFamily: fonts.textoFuerte, fontSize: 17, color: colors.tinta },
});
