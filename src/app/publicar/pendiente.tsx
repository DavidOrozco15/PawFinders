import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { ConfirmDelete } from '@/components/confirm-delete';
import { Photo } from '@/components/photo';
import { colors, fonts, spacing } from '@/constants/theme';
import {
  discardPending,
  reopenPending,
  retryPending,
  usePendingPosts,
  useSending,
  type PendingPost,
} from '@/lib/outbox';
import {
  isFoundDraft,
  isFoundStarted,
  useFoundDraft,
  usePostDraft,
  getNextStep,
} from '@/lib/post-draft';
import { useSession } from '@/lib/session';

const messages = {
  pendiente: {
    title: 'Guardamos tu reporte en el teléfono',
    text: 'No hay internet ahora. Lo publicaremos apenas vuelva la conexión, con la app abierta. No tienes que llenarlo otra vez.',
  },
  limite: {
    title: 'Ya publicaste 2 mascotas hoy',
    text: 'Este reporte sigue guardado en tu teléfono. Vuelve mañana y toca “Intentar ahora”.',
  },
  error: {
    title: 'No pudimos publicar tu reporte',
    text: 'Sigue guardado en tu teléfono. Intenta otra vez o corrígelo.',
  },
} as const;

/** PUB-05: reporte que espera a que vuelva internet. */
export default function PendienteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loaded, pending } = usePendingPosts();
  const [leaving, setLeaving] = useState(false);
  const item = pending.find(({ draft }) => draft.id === id);
  if (item) return <Pending item={item} onLeave={() => setLeaving(true)} />;
  // Salió de la lista porque ya se envió.
  return loaded && !leaving ? (
    <Redirect href={{ pathname: '/publicar/listo', params: { id } }} />
  ) : null;
}

function Pending({ item, onLeave }: { item: PendingPost; onLeave: () => void }) {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const sending = useSending();
  const { draft: openLost } = usePostDraft();
  const { draft: openFound } = useFoundDraft();
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { draft, problem } = item;
  const openDraft = isFoundDraft(draft) ? openFound && isFoundStarted(openFound) : openLost;
  const { title, text } = messages[problem ?? 'pendiente'];
  const goHome = () => router.dismissTo('/');

  return (
    <AccountScreen
      back={{ cerrar: true, onPress: goHome }}
      footer={
        confirming ? (
          <ConfirmDelete
            question="¿Eliminar este reporte sin publicarlo? No se puede deshacer."
            onKeep={() => setConfirming(false)}
            deleting={sending}
            onDelete={async () => {
              onLeave();
              await discardPending(uid, draft.id);
              goHome();
            }}
          />
        ) : (
          <>
            {tried && !sending && !problem ? (
              <Text accessibilityLiveRegion="polite" style={styles.note}>
                Todavía no hay conexión. Seguiremos intentando.
              </Text>
            ) : null}
            <Button
              label="Intentar ahora"
              onPress={async () => {
                await retryPending(uid, draft.id);
                setTried(true);
              }}
              loading={sending}
            />
            <View style={styles.row}>
              {/* Solo hay un borrador: con otro reporte a medias, corregir este lo borraría. */}
              {openDraft ? null : (
                <View style={styles.column}>
                  <Button
                    label="Corregir"
                    variant="suave"
                    disabled={sending}
                    onPress={async () => {
                      onLeave();
                      await reopenPending(uid, item);
                      router.replace(getNextStep(draft));
                    }}
                  />
                </View>
              )}
              <View style={styles.column}>
                <Button
                  label="Eliminar"
                  variant="peligro"
                  disabled={sending}
                  onPress={() => setConfirming(true)}
                />
              </View>
            </View>
            <Button label="Volver al inicio" variant="texto" onPress={goHome} />
          </>
        )
      }>
      <View>
        <Photo
          path={draft.photo.path}
          uri={draft.photo.uri}
          label="Foto del reporte"
          icon="huella"
          iconSize={96}
          style={styles.photo}
        />
        <Text style={styles.badge}>Pendiente de enviar</Text>
      </View>
      <View style={styles.text}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.detail}>{text}</Text>
      </View>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  photo: { height: 260, borderRadius: 32 },
  badge: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 17,
    overflow: 'hidden',
    backgroundColor: colors.amarillo,
    fontFamily: fonts.textoFuerte,
    fontSize: 15,
    color: colors.tinta,
  },
  text: { gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, color: colors.tinta },
  detail: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
  note: {
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    color: colors.tinta,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
  column: { flex: 1 },
});
