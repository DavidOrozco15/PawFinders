import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { SwitchRow } from '@/components/switch-row';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { callShortNumber } from '@/lib/call';
import { EXTORTION, extortionSteps } from '@/lib/help';
import { MAX_REPORT_DETAIL } from '@/lib/reports';
import { useAction } from '@/lib/use-action';
import { useSendReport, type ReportParams } from '@/lib/use-send-report';

/** Escudo contra estafas: qué hacer si piden dinero por la mascota, y el reporte para el panel. */
export default function MePidioDineroScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<ReportParams>();
  const { busy, error, send } = useSendReport(params);
  const call = useAction();
  const [detail, setDetail] = useState('');
  const [block, setBlock] = useState(true);

  return (
    <AccountScreen
      title="Me pidió dinero"
      back={{
        cerrar: true,
        onPress: () => (router.canGoBack() ? router.back() : router.replace('/')),
      }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button
            label="Enviar reporte"
            variant="alerta"
            loading={busy}
            onPress={() => send('dinero', block, detail)}
          />
        </>
      }>
      <Hero icon="prohibido" title="No le envíes nada" color={colors.errorClaro}>
        Aunque diga que es urgente o te mande fotos. Quien quiere devolverla no te cobra.
      </Hero>
      <View style={styles.box}>
        {extortionSteps.map((step, index) => (
          <Text key={step} style={styles.step}>
            {index + 1}. {step}
          </Text>
        ))}
        {call.error ? <FieldError>{call.error}</FieldError> : null}
        <Button
          label={`Llamar al ${EXTORTION}`}
          variant="suave"
          icon={<Icon name="telefono" size={22} />}
          onPress={() => call.run(() => callShortNumber(EXTORTION))}
        />
      </View>
      <TextField
        label="¿Qué te pidió? (opcional)"
        value={detail}
        onChangeText={setDetail}
        maxLength={MAX_REPORT_DETAIL}
        multiline
        autoCapitalize="sentences"
        placeholder="Me pidió 200.000 pesos antes de decirme dónde está."
        hint="Solo lo lee quien administra PawFinders."
      />
      <View style={styles.block}>
        <SwitchRow
          label="Bloquear a esta persona"
          detail="No verás nada suyo, tampoco su teléfono, y dejará de ver el tuyo"
          value={block}
          onChange={setBlock}
        />
      </View>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
  step: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 23, color: colors.tinta },
  block: { paddingHorizontal: spacing.md, borderRadius: 24, backgroundColor: colors.blanco },
});
