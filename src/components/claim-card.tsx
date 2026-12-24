import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { ReportButton } from '@/components/report-button';
import { SharePhoneSheet } from '@/components/share-phone-sheet';
import { Tip } from '@/components/tip';
import { colors, fonts, spacing } from '@/constants/theme';
import { callPhone } from '@/lib/call';
import { getClaimantName } from '@/lib/claim-text';
import {
  answerClaim,
  shareKeeperPhone,
  useClaimantContact,
  withdrawKeeperPhone,
  type Claim,
} from '@/lib/claims';
import { capitalize, getSharePermission } from '@/lib/notice-text';
import { describeElapsed } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';

type ClaimCardProps = {
  claim: Claim;
  /** Seña que guardó quien cuida a la mascota. */
  secretSign: string;
  /** Con la publicación cerrada ya no se responde. */
  active: boolean;
  order: number;
};

/** CON-06: reclamo recibido, junto a la seña secreta para compararlos. */
export function ClaimCard({ claim, secretSign, active, order }: ClaimCardProps) {
  const now = useNow();
  const { busy, error, run } = useAction();
  const [sharing, setSharing] = useState(false);
  const who = getClaimantName(claim);
  const accepted = claim.answer === 'aceptado';
  const contact = useClaimantContact(claim.id, accepted);

  return (
    <Animated.View
      entering={FadeInDown.duration(340).delay(Math.min(order, 6) * 45)}
      style={styles.card}>
      <View>
        <Text style={styles.name}>{capitalize(who)}</Text>
        <Text style={styles.detail}>
          Dice que es su mascota, {describeElapsed(claim.createdAt, now)}
        </Text>
      </View>
      <View style={styles.compare}>
        <View style={[styles.sign, styles.theirs]}>
          <Text style={styles.label}>Su respuesta</Text>
          <Text style={styles.signText}>{claim.sign}</Text>
        </View>
        <View style={[styles.sign, styles.mine]}>
          <Text style={styles.label}>Tu seña secreta</Text>
          <Text style={styles.signText}>{secretSign || '…'}</Text>
        </View>
      </View>
      {claim.photoPath ? (
        <Photo
          path={claim.photoPath}
          label={`Foto que envió ${who}`}
          icon="huella"
          iconSize={56}
          style={styles.photo}
        />
      ) : (
        <Text style={styles.detail}>No envió ninguna foto.</Text>
      )}

      {accepted ? (
        <>
          <Tip icon="listo" color={colors.turquesaClaro}>
            <Strong>Aceptaste este reclamo.</Strong> Para la entrega, queden en un lugar público y
            de día.
          </Tip>
          {contact ? (
            <Button
              label={`Llamar a ${who}`}
              icon={<Icon name="telefono" size={22} color={colors.blanco} />}
              onPress={() => run(() => callPhone(contact.phone))}
            />
          ) : null}
          {claim.keeperContact ? (
            <Button
              label="Dejar de compartir mi número"
              variant="texto"
              onPress={() => run(() => withdrawKeeperPhone(claim))}
              loading={busy}
            />
          ) : active ? (
            <>
              {contact ? null : (
                <Tip icon="telefono">
                  {capitalize(who)} no ha dejado su teléfono. Comparte el tuyo para que te llame.
                </Tip>
              )}
              <Button
                label="Compartir mi número"
                variant={contact ? 'suave' : 'principal'}
                onPress={() => setSharing(true)}
              />
            </>
          ) : null}
          {active ? (
            <Button
              label="Cambiar a “No coincide”"
              variant="peligro"
              onPress={() => run(() => answerClaim(claim, 'rechazado'))}
              disabled={busy}
            />
          ) : null}
        </>
      ) : claim.answer === 'rechazado' ? (
        <>
          <Tip icon="equis">
            Respondiste que no coincide. {capitalize(who)} no puede volver a intentarlo.
          </Tip>
          {active ? (
            <Button
              label="Cambiar a “Sí coincide”"
              variant="texto"
              onPress={() => run(() => answerClaim(claim, 'aceptado'))}
              loading={busy}
            />
          ) : null}
        </>
      ) : active ? (
        <>
          <Text style={styles.detail}>
            Si dices que sí, verás su teléfono, si lo dejó. Nunca le mostramos tu seña secreta.
          </Text>
          <View style={styles.buttons}>
            <View style={styles.button}>
              <Button
                label="No coincide"
                variant="suave"
                onPress={() => run(() => answerClaim(claim, 'rechazado'))}
                disabled={busy}
              />
            </View>
            <View style={styles.button}>
              <Button
                label="Sí coincide"
                onPress={() => run(() => answerClaim(claim, 'aceptado'))}
                disabled={busy}
              />
            </View>
          </View>
        </>
      ) : null}
      <ReportButton
        target={{ kind: 'reclamo', id: claim.id, personId: claim.claimantId }}
        name={capitalize(who)}
      />
      {error ? <FieldError>{error}</FieldError> : null}

      <SharePhoneSheet
        visible={sharing}
        who={who}
        permission={getSharePermission(who, 'reclamo')}
        onShare={(phone, name) => shareKeeperPhone(claim, phone, name)}
        onClose={() => setSharing(false)}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm, borderRadius: 30, backgroundColor: colors.blanco },
  name: { fontFamily: fonts.titulo, fontSize: 22, lineHeight: 27, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 21, color: colors.tintaSuave },
  compare: { flexDirection: 'row', gap: 10 },
  sign: { flex: 1, padding: 14, gap: 4, borderRadius: 20 },
  theirs: { backgroundColor: colors.turquesaClaro },
  mine: { backgroundColor: colors.amarilloClaro },
  label: { fontFamily: fonts.textoFuerte, fontSize: 14, color: colors.tinta },
  signText: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 22, color: colors.tinta },
  photo: { height: 200, borderRadius: 20 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1 },
});
