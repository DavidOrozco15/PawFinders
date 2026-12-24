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
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { ProofAnswer } from '@/components/proof-answer';
import { ReportButton } from '@/components/report-button';
import { SharePhoneSheet } from '@/components/share-phone-sheet';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { callPhone } from '@/lib/call';
import { enterFromBottom } from '@/lib/motion';
import { useNotices } from '@/lib/notice-list';
import {
  capitalize,
  getOwnerName,
  getPetName,
  getSharePermission,
  isAnswerUnread,
  isProofPending,
} from '@/lib/notice-text';
import { deleteNotice, markNotice, sharePhone, withdrawPhone, type Notice } from '@/lib/notices';
import { usePost } from '@/lib/posts';
import { describeElapsed } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';
import { formatPhone } from '@/lib/validation';

/** CON-05: lo que ve quien avisó, antes y después de la respuesta del dueño. */
export default function AvisoScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sent } = useNotices();
  const notice = sent.data?.find((item) => item.id === id);
  if (notice) return <SentNotice notice={notice} />;
  return (
    <AccountScreen
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/avisos')) }}>
      {sent.data ? (
        <Hero icon="avisos" title="Este aviso ya no está">
          Lo eliminaste, o la familia retiró su reporte.
        </Hero>
      ) : (
        <LoadState failed={sent.failed} />
      )}
    </AccountScreen>
  );
}

function SentNotice({ notice }: { notice: Notice }) {
  const router = useRouter();
  const now = useNow();
  const focused = useIsFocused();
  const { data: post } = usePost(notice.postId);
  const { busy, error, run } = useAction();
  const [sharing, setSharing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { finderContact, ownerContact } = notice;
  const pet = getPetName(notice.petName);
  const owner = getOwnerName(notice);
  const closed = post?.status === 'en-casa';
  const pending = isProofPending(notice);
  const goHome = () => router.dismissTo('/');

  const unread = isAnswerUnread(notice);
  useEffect(() => {
    if (focused && unread) markNotice(notice, 'finderSeenAt');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Solo cuando llega una respuesta.
  }, [focused, unread]);

  const remove = async () => {
    // Al borrarlo, esta pantalla se queda sin aviso: primero se sale.
    if (await run(() => deleteNotice(notice))) router.dismissTo('/avisos');
  };

  return (
    <AccountScreen
      title="Tu aviso"
      back={{
        cerrar: !ownerContact,
        onPress: () => (router.canGoBack() ? router.back() : goHome()),
      }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          {confirming ? (
            <ConfirmDelete
              question={`¿Eliminar tu aviso de ${pet}? El dueño dejará de verlo.`}
              onKeep={() => setConfirming(false)}
              onDelete={remove}
              deleting={busy}
            />
          ) : (
            <>
              <Button label="Volver al inicio" onPress={goHome} />
              {finderContact ? (
                <Button
                  label="Dejar de compartir mi teléfono"
                  variant="texto"
                  onPress={() => run(() => withdrawPhone(notice, 'finder'))}
                  loading={busy}
                />
              ) : closed ? null : (
                <Button
                  label="Agregar mi teléfono"
                  variant="texto"
                  onPress={() => setSharing(true)}
                />
              )}
              <ReportButton
                target={{ kind: 'aviso', id: notice.id, personId: notice.ownerId }}
                name={capitalize(owner)}
                label="Reportar a esta persona"
              />
              <Button
                label="Eliminar mi aviso"
                variant="peligro"
                onPress={() => setConfirming(true)}
                disabled={busy}
              />
            </>
          )}
        </>
      }>
      {pending && !closed ? <ProofAnswer notice={notice} /> : null}
      <View style={styles.tiles}>
        {ownerContact ? (
          <Animated.View entering={enterFromBottom} style={[styles.hero, styles.answer]}>
            <Text style={styles.answerText}>{capitalize(owner)} compartió su número contigo</Text>
            <Text selectable style={styles.phone}>
              {formatPhone(ownerContact.phone)}
            </Text>
            <Button
              label={`Llamar a ${notice.ownerName || 'su dueño'}`}
              variant="suave"
              icon={<Icon name="telefono" size={22} />}
              onPress={() => run(() => callPhone(ownerContact.phone))}
            />
          </Animated.View>
        ) : (
          <Animated.View entering={enterFromBottom} style={styles.hero}>
            <View style={styles.check}>
              <Icon name={closed ? 'corazon' : 'listo'} size={35} color={colors.verdeProfundo} />
            </View>
            <Text accessibilityRole="header" style={styles.heroTitle}>
              {closed ? `${capitalize(pet)} ya está en casa` : `Avisamos al dueño de ${pet}`}
            </Text>
          </Animated.View>
        )}
        <Press
          accessibilityRole="button"
          accessibilityLabel={`Ver el reporte de ${pet}`}
          onPress={() =>
            router.push({ pathname: '/publicacion/[id]', params: { id: notice.postId } })
          }
          style={styles.summary}>
          <Photo
            path={post?.photoPath ?? null}
            label={`Foto de ${pet}`}
            icon="huella"
            style={styles.photo}
          />
          <View style={styles.summaryText}>
            <Text style={styles.strong}>Enviado {describeElapsed(notice.createdAt, now)}</Text>
            <Text style={styles.detail}>
              {notice.openedAt ? 'El dueño ya lo abrió' : 'El dueño aún no lo ha abierto'}
            </Text>
          </View>
          <Icon name="flecha" size={20} />
        </Press>
      </View>

      {pending || closed ? null : <ProofAnswer notice={notice} />}
      {notice.thankedAt ? (
        <Tip icon="corazon">La familia de {pet} te da las gracias por tu ayuda.</Tip>
      ) : null}
      {finderContact ? (
        <Tip icon="telefono" color={colors.turquesaClaro}>
          El dueño puede llamarte al {formatPhone(finderContact.phone)}.
        </Tip>
      ) : null}
      {ownerContact ? (
        <Tip icon="escudo" color={colors.turquesaClaro}>
          Para la entrega, queden en un lugar público y de día. Usa el número solo para devolver a{' '}
          {pet}.
        </Tip>
      ) : closed ? null : (
        <>
          <Tip icon="telefono" color={colors.blanco}>
            Si comparte su número contigo, lo verás aquí.
          </Tip>
          <Tip icon="corazon">
            Mientras responde, dale agua, busca un lugar tranquilo y no dejes sola a la mascota en
            la calle.
          </Tip>
        </>
      )}

      <SharePhoneSheet
        visible={sharing}
        who={owner}
        permission={getSharePermission(owner)}
        onShare={(phone, name) => sharePhone(notice, 'finder', phone, name)}
        onClose={() => setSharing(false)}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  tiles: { gap: spacing.sm },
  hero: {
    minHeight: 200,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.turquesa,
    justifyContent: 'space-between',
  },
  check: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: colors.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontFamily: fonts.titulo, fontSize: 30, lineHeight: 34, color: colors.tinta },
  answer: { padding: 20, backgroundColor: colors.verdeProfundo },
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
  summaryText: { flex: 1 },
  strong: { fontFamily: fonts.textoSemi, fontSize: 17, lineHeight: 23, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
});
