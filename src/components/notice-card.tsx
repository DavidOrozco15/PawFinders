import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { MoneyButton, NoMoneyTip } from '@/components/money-alert';
import { Photo } from '@/components/photo';
import { PlaceMap } from '@/components/place-map';
import { ProofRequest } from '@/components/proof-request';
import { ReportButton } from '@/components/report-button';
import { SharePhoneSheet } from '@/components/share-phone-sheet';
import { Tip } from '@/components/tip';
import { colors, fonts, spacing } from '@/constants/theme';
import { callPhone } from '@/lib/call';
import { enterInOrder } from '@/lib/motion';
import { capitalize, getFinderName, getSharePermission } from '@/lib/notice-text';
import { sharePhone, withdrawPhone, type Notice } from '@/lib/notices';
import { describeElapsed } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';

type NoticeCardProps = {
  notice: Notice;
  /** El reporte sigue abierto. */
  active: boolean;
  /** Seña de la ficha de la mascota, para comparar. */
  secretSign: string;
  order: number;
};

/** CON-05: aviso que recibió el dueño. */
export function NoticeCard({ notice, active, secretSign, order }: NoticeCardProps) {
  const now = useNow();
  const { busy, error, run } = useAction();
  const [sharing, setSharing] = useState(false);
  const who = getFinderName(notice);
  const { finderContact, ownerContact } = notice;
  const target = { kind: 'aviso', id: notice.id, personId: notice.finderId } as const;

  return (
    <Animated.View entering={enterInOrder(order)} style={styles.card}>
      <View style={styles.summary}>
        <Photo
          path={notice.photoPath}
          label={`Foto que envió ${who}`}
          icon="huella"
          iconSize={44}
          style={styles.photo}
        />
        <View style={styles.text}>
          <Text style={styles.name}>{capitalize(who)}</Text>
          <Text style={styles.detail}>
            {capitalize(describeElapsed(notice.createdAt, now))}
            {notice.place ? `, ${notice.place}` : ''}
          </Text>
          {notice.note ? <Text style={styles.note}>“{notice.note}”</Text> : null}
        </View>
      </View>
      <PlaceMap
        initial={notice.location}
        close
        label={`Mapa con el lugar que marcó ${who}`}
        style={styles.map}
      />

      <NoMoneyTip />
      <ProofRequest notice={notice} active={active} secretSign={secretSign} />

      {finderContact ? (
        <Button
          label={`Llamar a ${who}`}
          icon={<Icon name="telefono" size={22} color={colors.blanco} />}
          onPress={() => run(() => callPhone(finderContact.phone))}
        />
      ) : null}
      {ownerContact ? (
        <>
          <Tip icon="listo" color={colors.turquesaClaro}>
            <Strong>{capitalize(who)} ya tiene tu número.</Strong> Lo ve en su aviso para llamarte.
          </Tip>
          <Button
            label="Dejar de compartir mi número"
            variant="texto"
            onPress={() => run(() => withdrawPhone(notice, 'owner'))}
            loading={busy}
          />
        </>
      ) : finderContact ? null : (
        <>
          <Tip icon="telefono">
            {capitalize(who)} no dejó su teléfono. Comparte el tuyo para que te llame.
          </Tip>
          <Button label="Compartir mi número" onPress={() => setSharing(true)} />
        </>
      )}
      <View>
        <MoneyButton target={target} name={capitalize(who)} />
        <ReportButton target={target} name={capitalize(who)} />
      </View>
      {error ? <FieldError>{error}</FieldError> : null}

      <SharePhoneSheet
        visible={sharing}
        who={who}
        permission={getSharePermission(who)}
        onShare={(phone, name) => sharePhone(notice, 'owner', phone, name)}
        onClose={() => setSharing(false)}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.sm, gap: spacing.sm, borderRadius: 30, backgroundColor: colors.blanco },
  summary: { flexDirection: 'row', gap: 14 },
  photo: { width: 92, height: 92, borderRadius: 20 },
  text: { flex: 1, paddingTop: 4, gap: 4 },
  name: { fontFamily: fonts.titulo, fontSize: 20, lineHeight: 24, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
  note: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tinta },
  map: { height: 130, borderRadius: 20 },
});
