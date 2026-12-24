import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { FieldError } from '@/components/field-error';
import { HouseLogo } from '@/components/house-logo';
import { Icon, type IconName } from '@/components/icon';
import { Intro } from '@/components/note';
import { PermissionCard } from '@/components/permission-card';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getAuthErrorMessage } from '@/lib/auth-errors';
import { consents, dataPermission, type ConsentType } from '@/lib/consents';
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

/** CTA-04. También vuelve a pedir los permisos que falten: porque no se guardaron o porque su texto cambió. */
export default function NormasScreen() {
  const router = useRouter();
  const { missingConsents, acceptMissingConsents, signOut } = useSession();
  const [checked, setChecked] = useState<ConsentType[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const incomplete = missingConsents.some((type) => !checked.includes(type));

  const needsData = missingConsents.includes('datos');
  const others = missingConsents.filter((type) => type !== 'datos');
  const showsRules = missingConsents.includes('normas');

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
      title={showsRules ? 'Antes de empezar' : 'Revisa tu permiso'}
      back={{ label: 'Cerrar sesión', onPress: signOut }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Aceptar y seguir" onPress={submit} loading={loading} />
        </>
      }>
      {showsRules ? (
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
      ) : (
        <Intro>
          Ahora toda cuenta lleva nombre, teléfono y fecha de nacimiento. Para seguir usando la app,
          lee cómo cuidamos tus datos y vuelve a aceptarlo.
        </Intro>
      )}
      <View style={styles.consents}>
        {needsData ? (
          <PermissionCard
            title="Así cuidamos tus datos"
            icon="escudo"
            points={dataPermission.points}
            link={{ label: 'Leer la política completa', onPress: () => router.push('/politica') }}>
            <Checkbox
              label={consents.datos.label}
              checked={checked.includes('datos')}
              onChange={(value) => toggle('datos', value)}
            />
          </PermissionCard>
        ) : null}
        {others.length > 0 ? (
          <View style={styles.others}>
            {others.map((type) => (
              <Checkbox
                key={type}
                label={consents[type].label}
                checked={checked.includes(type)}
                onChange={(value) => toggle(type, value)}
                link={
                  type === 'normas'
                    ? { label: 'Leer los términos de uso', onPress: () => router.push('/terminos') }
                    : undefined
                }
              />
            ))}
          </View>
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
  consents: { gap: spacing.sm },
  others: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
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
