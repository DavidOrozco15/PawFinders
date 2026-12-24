import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { FieldError } from '@/components/field-error';
import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { Row, RowGroup } from '@/components/row';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { callPhone, callShortNumber } from '@/lib/call';
import { EMERGENCY, helpContacts, injuredSteps, questions } from '@/lib/help';
import { useAction } from '@/lib/use-action';
import { formatPhone } from '@/lib/validation';

/** PER-05: a quién llamar y qué hacer. Los teléfonos están en `src/lib/help.ts`. */
export default function AyudaScreen() {
  const router = useRouter();
  const { error, run } = useAction();
  return (
    <AccountScreen
      title="Ayuda y emergencias"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/perfil')) }}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={`Llamar al ${EMERGENCY}, Policía`}
        onPress={() => run(() => callShortNumber(EMERGENCY))}
        style={styles.emergency}>
        <View style={styles.emergencyText}>
          <Text style={styles.number}>{EMERGENCY}</Text>
          <Text style={styles.detail}>Policía: maltrato o animal en peligro</Text>
        </View>
        <Icon name="telefono" size={34} />
      </Press>
      {error ? <FieldError>{error}</FieldError> : null}

      <RowGroup title="A quién llamar">
        {helpContacts.map(({ id, name, detail, phone }) => (
          <Row
            key={id}
            icon={phone ? 'telefono' : 'reloj'}
            label={name}
            detail={`${detail}. ${phone ? formatPhone(phone) : 'Teléfono por confirmar'}`}
            onPress={phone ? () => run(() => callPhone(phone)) : undefined}
          />
        ))}
      </RowGroup>

      <Expandable icon="ayuda" title="Encontré un animal herido">
        {injuredSteps.map((step, index) => (
          <Text key={step} style={styles.answer}>
            {index + 1}. {step}
          </Text>
        ))}
      </Expandable>

      <Text accessibilityRole="header" style={styles.title}>
        Preguntas frecuentes
      </Text>
      <View style={styles.questions}>
        {questions.map(({ question, answer }) => (
          <Expandable key={question} icon="pregunta" title={question}>
            <Text style={styles.answer}>{answer}</Text>
          </Expandable>
        ))}
      </View>

      <RowGroup title="Sobre la app">
        <Row
          icon="correo"
          label="Escríbenos"
          detail="Quejas, sugerencias o algo que no funciona"
          onPress={() => router.push('/escribenos')}
        />
        <Row
          icon="huella"
          label="Conoce PawFinders"
          detail="Mira otra vez las diapositivas de bienvenida"
          onPress={() => router.push('/conoce')}
        />
      </RowGroup>
    </AccountScreen>
  );
}

type ExpandableProps = { icon: IconName; title: string; children: ReactNode };

function Expandable({ icon, title, children }: ExpandableProps) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.box}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={styles.boxHeader}>
        <Icon name={icon} size={22} />
        <Text style={styles.boxTitle}>{title}</Text>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Icon name="flecha" size={20} />
        </View>
      </Press>
      {open ? <View style={styles.boxBody}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  emergency: {
    padding: 20,
    gap: spacing.md,
    borderRadius: radius.bloque,
    backgroundColor: colors.amarillo,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emergencyText: { flex: 1 },
  number: { fontFamily: fonts.titulo, fontSize: 52, lineHeight: 58, color: colors.tinta },
  detail: { fontFamily: fonts.textoFuerte, fontSize: 16, lineHeight: 21, color: colors.tinta },
  title: { fontFamily: fonts.titulo, fontSize: 20, lineHeight: 24, color: colors.tinta },
  questions: { marginTop: -8, gap: 10 },
  box: { borderRadius: 24, backgroundColor: colors.blanco },
  boxHeader: {
    minHeight: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  boxTitle: {
    flex: 1,
    fontFamily: fonts.textoFuerte,
    fontSize: 16,
    lineHeight: 21,
    color: colors.tinta,
  },
  boxBody: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: 10 },
  answer: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 22, color: colors.tinta },
});
