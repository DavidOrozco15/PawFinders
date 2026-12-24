import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { FieldError } from '@/components/field-error';
import { HouseLogo } from '@/components/house-logo';
import { Icon, type IconName } from '@/components/icon';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getAuthErrorMessage } from '@/lib/auth-errors';
import { consents, type ConsentType } from '@/lib/consents';
import { useSession } from '@/lib/session';

type Rule = { icon: IconName; color: string; title: string; text: string };

const rules: Rule[][] = [
  [
    {
      icon: 'listo',
      color: colors.turquesaClaro,
      title: 'Reportes reales',
      text: 'Solo mascotas que existen y fotos tuyas.',
    },
    {
      icon: 'telefono',
      color: colors.turquesaClaro,
      title: 'Sin teléfonos',
      text: 'No los escribas en las publicaciones.',
    },
  ],
  [
    {
      icon: 'prohibido',
      color: colors.amarilloClaro,
      title: 'Sin recompensas falsas',
      text: 'Nunca pidas dinero para devolver una mascota.',
    },
    {
      icon: 'bandera',
      color: colors.amarilloClaro,
      title: 'Reporta abusos',
      text: 'Revisamos y bloqueamos cuentas.',
    },
  ],
];

const links = {
  edad: undefined,
  datos: { label: 'Leer la política', href: '/politica' },
  normas: { label: 'Leer los términos de uso', href: '/terminos' },
} as const;

/** CTA-04. También vuelve a pedir los permisos del registro si no quedaron guardados. */
export default function NormasScreen() {
  const router = useRouter();
  const { missingConsents, acceptMissingConsents, signOut } = useSession();
  const [checked, setChecked] = useState<ConsentType[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const incomplete = missingConsents.some((type) => !checked.includes(type));

  const toggle = (type: ConsentType, value: boolean) =>
    setChecked(value ? [...checked, type] : checked.filter((item) => item !== type));

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (incomplete) return;
    setLoading(true);
    try {
      await acceptMissingConsents();
    } catch (cause) {
      setError(getAuthErrorMessage(cause));
    }
    setLoading(false);
  };

  return (
    <AccountScreen
      title="Antes de empezar"
      back={{ label: 'Cerrar sesión', onPress: signOut }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Aceptar y seguir" onPress={submit} loading={loading} />
        </>
      }>
      <View style={styles.grid}>
        <View style={styles.main}>
          <HouseLogo background={colors.turquesa} />
          <Text style={styles.mainText}>Aquí nos ayudamos a volver a casa</Text>
        </View>
        {rules.map((row) => (
          <View key={row[0].title} style={styles.row}>
            {row.map(({ icon, color, title, text }) => (
              <View key={title} style={styles.rule}>
                <View style={[styles.icon, { backgroundColor: color }]}>
                  <Icon name={icon} />
                </View>
                <Text style={styles.ruleTitle}>{title}</Text>
                <Text style={styles.ruleText}>{text}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
      <View>
        {missingConsents.map((type) => {
          const link = links[type];
          return (
            <Checkbox
              key={type}
              label={consents[type].label}
              checked={checked.includes(type)}
              onChange={(value) => toggle(type, value)}
              link={link && { label: link.label, onPress: () => router.push(link.href) }}
            />
          );
        })}
        {missingConsents.includes('datos') ? (
          <Text style={styles.ruleText}>{consents.datos.text}</Text>
        ) : null}
        {submitted && incomplete ? (
          <FieldError>
            {missingConsents.length === 1
              ? 'Marca la casilla para seguir'
              : 'Marca todas las casillas para seguir'}
          </FieldError>
        ) : null}
      </View>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  main: {
    minHeight: 170,
    padding: spacing.md,
    borderRadius: radius.bloque,
    backgroundColor: colors.turquesa,
    justifyContent: 'space-between',
  },
  mainText: { fontFamily: fonts.titulo, fontSize: 26, lineHeight: 30, color: colors.tinta },
  rule: {
    flex: 1,
    minHeight: 164,
    padding: spacing.md,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    gap: 6,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    marginBottom: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleTitle: { fontFamily: fonts.titulo, fontSize: 19, lineHeight: 22, color: colors.tinta },
  ruleText: {
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 20,
    color: colors.tintaSuave,
  },
});
