import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { ConfirmDelete } from '@/components/confirm-delete';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { MoneyButton, NoMoneyTip } from '@/components/money-alert';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { ReportButton } from '@/components/report-button';
import { SharePhoneSheet } from '@/components/share-phone-sheet';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { callPhone } from '@/lib/call';
import { useClaims } from '@/lib/claim-list';
import { getKeeperName, isClaimAnswerUnread } from '@/lib/claim-text';
import {
  deleteClaim,
  markClaim,
  shareClaimantPhone,
  useClaimantContact,
  withdrawClaimantPhone,
  type Claim,
} from '@/lib/claims';
import { enterFromBottom } from '@/lib/motion';
import { capitalize, getSharePermission } from '@/lib/notice-text';
import { usePost } from '@/lib/posts';
import { describeElapsed } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';
import { formatPhone } from '@/lib/validation';

/** CON-06: lo que ve quien reclamó, antes y después de la respuesta. */
export default function ReclamoScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sent } = useClaims();
  const claim = sent.data?.find((item) => item.id === id);
  if (claim) return <SentClaim claim={claim} />;
  return (
    <AccountScreen
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/avisos')) }}>
      {sent.data ? (
        <Hero icon="escudo" title="Este reclamo ya no está">
          Lo retiraste, o quien la cuida eliminó su publicación.
        </Hero>
      ) : (
        <LoadState failed={sent.failed} />
      )}
    </AccountScreen>
  );
}

const pending = {
  title: 'Estamos comprobando que es tuya',
  text: 'La persona que la cuida va a revisar tu seña. Si coincide, te llegará su respuesta en Avisos.',
  color: colors.turquesa,
  icon: 'escudo',
} as const;
const accepted = {
  title: 'Tu seña coincide',
  text: 'Quien la cuida aceptó tu reclamo.',
  color: colors.turquesa,
  icon: 'corazon',
} as const;
const rejected = {
  title: 'Tu seña no coincidió',
  text: 'Quien la cuida comparó tu respuesta con la seña que guardó y no era la misma. No puede ver tu teléfono.',
  color: colors.amarilloClaro,
  icon: 'escudo',
} as const;
const returned = {
  title: 'Ya está con su familia',
  text: 'Quien la cuidaba cerró la publicación.',
  color: colors.turquesa,
  icon: 'corazon',
} as const;

function SentClaim({ claim }: { claim: Claim }) {
  const router = useRouter();
  const now = useNow();
  const focused = useIsFocused();
  const { data: post } = usePost(claim.postId);
  const contact = useClaimantContact(claim.id, true);
  const { busy, error, run } = useAction();
  const [sharing, setSharing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { answer, keeperContact } = claim;
  const keeper = getKeeperName(claim);
  const closed = post?.status === 'en-casa';
  const target = { kind: 'reclamo', id: claim.id, personId: claim.keeperId } as const;
  const goHome = () => router.dismissTo('/');
  const state =
    answer === 'aceptado'
      ? accepted
      : answer === 'rechazado'
        ? rejected
        : closed
          ? returned
          : pending;

  const unread = isClaimAnswerUnread(claim);
  useEffect(() => {
    if (focused && unread) markClaim(claim, 'claimantSeenAt');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Solo cuando llega una respuesta.
  }, [focused, unread]);

  const remove = async () => {
    // Al borrarlo, esta pantalla se queda sin reclamo: primero se sale.
    if (await run(() => deleteClaim(claim, contact))) router.dismissTo('/avisos');
  };

  return (
    <AccountScreen
      title="Tu reclamo"
      back={{
        cerrar: !answer,
        onPress: () => (router.canGoBack() ? router.back() : goHome()),
      }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          {confirming ? (
            <ConfirmDelete
              question="¿Retirar tu reclamo? Quien la cuida dejará de verlo."
              onKeep={() => setConfirming(false)}
              onDelete={remove}
              deleting={busy}
            />
          ) : (
            <>
              <Button label="Volver al inicio" onPress={goHome} />
              {contact ? (
                <Button
                  label="Dejar de compartir mi teléfono"
                  variant="texto"
                  onPress={() => run(() => withdrawClaimantPhone(claim, contact))}
                  loading={busy}
                />
              ) : closed || answer === 'rechazado' ? null : (
                <Button
                  label="Agregar mi teléfono"
                  variant="texto"
                  onPress={() => setSharing(true)}
                />
              )}
              <MoneyButton target={target} name={capitalize(keeper)} />
              <ReportButton
                target={target}
                name={capitalize(keeper)}
                label="Reportar a esta persona"
              />
              {answer === 'rechazado' ? null : (
                <Button
                  label="Retirar mi reclamo"
                  variant="peligro"
                  onPress={() => setConfirming(true)}
                  disabled={busy}
                />
              )}
            </>
          )}
        </>
      }>
      {keeperContact ? (
        <Animated.View entering={enterFromBottom} style={styles.answer}>
          <Text style={styles.answerText}>
            Tu seña coincide. {capitalize(keeper)} compartió su número contigo
          </Text>
          <Text selectable style={styles.phone}>
            {formatPhone(keeperContact.phone)}
          </Text>
          <Button
            label={`Llamar a ${keeper}`}
            variant="suave"
            icon={<Icon name="telefono" size={22} />}
            onPress={() => run(() => callPhone(keeperContact.phone))}
          />
        </Animated.View>
      ) : (
        <Hero icon={state.icon} title={state.title} color={state.color}>
          {state.text}
        </Hero>
      )}

      {answer === 'aceptado' && !keeperContact ? (
        <Tip icon="telefono">
          {contact
            ? `Puede llamarte al ${formatPhone(contact.phone)}.`
            : 'No dejaste tu teléfono. Agrégalo para que te llame, o espera a que comparta el suyo.'}
        </Tip>
      ) : contact && !answer ? (
        <Tip icon="candado" color={colors.turquesaClaro}>
          Tu teléfono, {formatPhone(contact.phone)}, solo se verá si acepta tu reclamo.
        </Tip>
      ) : null}
      {answer === 'aceptado' && !closed ? (
        <>
          <Tip icon="escudo" color={colors.turquesaClaro}>
            Para la entrega, queden en un lugar público y de día.
          </Tip>
          <NoMoneyTip />
        </>
      ) : null}

      <Press
        accessibilityRole="button"
        accessibilityLabel="Ver la publicación"
        onPress={() => router.push({ pathname: '/publicacion/[id]', params: { id: claim.postId } })}
        style={styles.summary}>
        <Photo
          path={post?.photoPath ?? null}
          label="Foto de la mascota encontrada"
          icon="huella"
          style={styles.photo}
        />
        <View style={styles.summaryText}>
          <Text style={styles.strong}>Tu seña: “{claim.sign}”</Text>
          <Text style={styles.detail}>
            Enviada {describeElapsed(claim.createdAt, now)}.{' '}
            {answer ? '' : claim.openedAt ? 'Ya la abrió.' : 'Aún no la ha abierto.'}
          </Text>
        </View>
        <Icon name="flecha" size={20} />
      </Press>

      <SharePhoneSheet
        visible={sharing}
        who={keeper}
        permission={getSharePermission(keeper, 'reclamo', answer !== 'aceptado')}
        onShare={(phone) => shareClaimantPhone(claim, phone)}
        onClose={() => setSharing(false)}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  answer: {
    minHeight: 200,
    padding: 20,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.verdeProfundo,
    justifyContent: 'space-between',
  },
  answerText: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 22, color: colors.blanco },
  phone: { fontFamily: fonts.titulo, fontSize: 38, color: colors.blanco },
  summary: {
    padding: spacing.sm,
    gap: 14,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  photo: { width: 72, height: 72, borderRadius: 18 },
  summaryText: { flex: 1, gap: 2 },
  strong: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 22, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
});
