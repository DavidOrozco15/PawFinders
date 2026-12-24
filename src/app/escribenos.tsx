import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { FieldError } from '@/components/field-error';
import { LoadState } from '@/components/load-state';
import { TextField } from '@/components/text-field';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import {
  complaintKinds,
  createComplaintId,
  getComplaintTextError,
  markReply,
  MAX_COMPLAINT_TEXT,
  sendComplaint,
  watchComplaints,
  type Complaint,
  type ComplaintKind,
} from '@/lib/complaints';
import { useSession } from '@/lib/session';
import { describeDay } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useWatched } from '@/lib/use-watched';

/** PER-05: quejas y sugerencias para el dueño de la app, y sus respuestas. */
export default function EscribenosScreen() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const complaints = useWatched(watchComplaints);
  const { busy, error, run } = useAction();
  // El mismo `id` en cada intento evita enviarlo dos veces.
  const [id, setId] = useState(createComplaintId);
  /** `tipo`: se llega desde una publicación retirada o una cuenta suspendida. */
  const { tipo } = useLocalSearchParams<{ tipo?: ComplaintKind }>();
  const [kind, setKind] = useState<ComplaintKind | null>(tipo ?? null);
  const [text, setText] = useState('');
  const [checked, setChecked] = useState(false);
  const [sent, setSent] = useState(false);
  const textError = getComplaintTextError(text);

  const unread = complaints.data?.filter((complaint) => complaint.unread).map(({ id }) => id);
  const unreadIds = unread?.join() ?? '';
  useEffect(() => {
    if (unreadIds) unreadIds.split(',').forEach((item) => markReply(item));
  }, [unreadIds]);

  const submit = async () => {
    setChecked(true);
    setSent(false);
    if (!kind || textError) return;
    if (!(await run(() => sendComplaint(uid, { id, kind, text })))) return;
    setId(createComplaintId());
    setKind(null);
    setText('');
    setChecked(false);
    setSent(true);
  };

  return (
    <AccountScreen
      title="Escríbenos"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Enviar mensaje" loading={busy} onPress={submit} />
        </>
      }>
      {sent ? (
        <View accessibilityLiveRegion="polite" style={styles.sent}>
          <Text style={styles.sentTitle}>Recibimos tu mensaje</Text>
          <Text style={styles.text}>Cuando te respondamos, lo verás en esta pantalla.</Text>
        </View>
      ) : null}
      <Chips
        label="¿De qué se trata?"
        options={complaintKinds}
        value={kind}
        onChange={setKind}
        error={checked && !kind ? 'Elige una opción' : null}
      />
      <TextField
        label="Tu mensaje"
        placeholder="Cuéntanos qué pasó o qué mejorarías"
        hint="No escribas contraseñas ni datos de tu banco."
        autoCapitalize="sentences"
        autoCorrect
        multiline
        maxLength={MAX_COMPLAINT_TEXT}
        value={text}
        onChangeText={setText}
        error={checked ? textError : null}
      />
      <Tip icon="escudo">
        Para quejarte de una publicación o de una persona, usa el botón <Strong>Reportar</Strong>{' '}
        que está en ella. Si hay peligro, llama al 123.
      </Tip>
      {complaints.data?.length ? (
        <View style={styles.list}>
          <Text accessibilityRole="header" style={styles.title}>
            Tus mensajes
          </Text>
          {complaints.data.map((complaint) => (
            <SentComplaint key={complaint.id} complaint={complaint} />
          ))}
        </View>
      ) : complaints.data ? null : (
        <LoadState failed={complaints.failed} />
      )}
    </AccountScreen>
  );
}

function SentComplaint({ complaint: { kind, text, createdAt, reply } }: { complaint: Complaint }) {
  const label = complaintKinds.find(({ value }) => value === kind)?.label;
  return (
    <View style={styles.card}>
      <Text style={styles.detail}>
        {label}. {describeDay(createdAt)}
      </Text>
      <Text style={styles.text}>{text}</Text>
      {reply ? (
        <View style={styles.reply}>
          <Text style={styles.replyTitle}>Te respondimos</Text>
          <Text style={styles.text}>{reply}</Text>
        </View>
      ) : (
        <Text style={styles.detail}>Aún sin respuesta</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sent: {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.bloque,
    backgroundColor: colors.turquesaClaro,
  },
  sentTitle: { fontFamily: fonts.titulo, fontSize: 19, color: colors.tinta },
  list: { gap: 10 },
  title: { fontFamily: fonts.titulo, fontSize: 20, lineHeight: 24, color: colors.tinta },
  card: { padding: spacing.md, gap: 8, borderRadius: 24, backgroundColor: colors.blanco },
  text: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 22, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 14, lineHeight: 19, color: colors.tintaSuave },
  reply: { padding: 14, gap: 4, borderRadius: 18, backgroundColor: colors.turquesaClaro },
  replyTitle: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
});
