import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Press } from '@/components/press';
import { SwitchRow } from '@/components/switch-row';
import { Tip } from '@/components/tip';
import { colors, fonts, spacing } from '@/constants/theme';
import { reportReasons, sendReport, type ReportReason, type ReportTarget } from '@/lib/reports';
import { useSession } from '@/lib/session';
import { useWithdrawFrom } from '@/lib/shared-phones';
import { useAction } from '@/lib/use-action';

export type ReportParams = {
  tipo: ReportTarget['kind'];
  id: string;
  persona: string;
  /** Cómo reconocerá a la persona en la lista de bloqueadas. */
  nombre: string;
};

/** CON-08: reporta una publicación, un aviso, una pista o un reclamo, y bloquea a esa persona. */
export default function ReportarScreen() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const { tipo, id, persona, nombre } = useLocalSearchParams<ReportParams>();
  const withdrawFrom = useWithdrawFrom();
  const { busy, error, run } = useAction();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [block, setBlock] = useState(true);
  const [missing, setMissing] = useState(false);

  const submit = async () => {
    setMissing(!reason);
    if (!reason) return;
    const sent = await run(async () => {
      // Primero se retira el teléfono: después de bloquear, su aviso ya no se ve.
      if (block) await withdrawFrom(persona);
      const label = block ? nombre || 'Una persona que reportaste' : null;
      await sendReport(uid, { kind: tipo, id, personId: persona }, reason, label);
    });
    if (sent) {
      router.replace({ pathname: '/reporte-enviado', params: { bloqueada: block ? '1' : '' } });
    }
  };

  return (
    <AccountScreen
      title="Reportar"
      back={{
        cerrar: true,
        onPress: () => (router.canGoBack() ? router.back() : router.replace('/')),
      }}
      footer={
        <>
          {missing ? <FieldError>Elige qué pasa</FieldError> : null}
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Enviar reporte" variant="alerta" loading={busy} onPress={submit} />
        </>
      }>
      <Text accessibilityRole="header" style={styles.title}>
        ¿Qué pasa con esta publicación o persona?
      </Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {reportReasons.map(({ value, label }) => {
          const selected = value === reason;
          return (
            <Press
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => {
                setReason(value);
                setMissing(false);
              }}
              style={[styles.option, selected && styles.optionSelected]}>
              <View style={[styles.radio, selected && styles.radioSelected]} />
              <Text style={styles.optionText}>{label}</Text>
            </Press>
          );
        })}
      </View>
      <View style={styles.block}>
        <SwitchRow
          label="Bloquear a esta persona"
          detail="No verás nada suyo y dejará de ver tu teléfono"
          value={block}
          onChange={setBlock}
        />
      </View>
      <Tip icon="escudo">
        No le diremos que fuiste tú. <Strong>Si estás en peligro, llama al 123.</Strong>
      </Tip>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.titulo, fontSize: 26, lineHeight: 31, color: colors.tinta },
  options: { gap: 10 },
  option: {
    minHeight: 56,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.blanco,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionSelected: { borderColor: colors.verdeProfundo, backgroundColor: colors.turquesaClaro },
  optionText: { flex: 1, fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.tintaSuave,
    backgroundColor: colors.blanco,
  },
  radioSelected: { borderWidth: 7, borderColor: colors.verdeProfundo },
  block: { paddingHorizontal: spacing.md, borderRadius: 24, backgroundColor: colors.blanco },
});
