import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { Note } from '@/components/note';
import { Photo } from '@/components/photo';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getPetName } from '@/lib/notice-text';
import type { Notice } from '@/lib/notices';
import { openPicker, preparePhoto, type PhotoDraft } from '@/lib/photos';
import { answerQuestion, MAX_ANSWER, sendLivePhoto } from '@/lib/proofs';
import { UserError } from '@/lib/saving';
import { useAction } from '@/lib/use-action';
import { getNoticeTextError } from '@/lib/validation';

/** Escudo contra estafas: lo que el dueño le pidió a quien avisó, y sus respuestas. */
export function ProofAnswer({ notice }: { notice: Notice }) {
  const { question, livePhoto } = notice;
  const pet = getPetName(notice.petName);
  return (
    <>
      {question ? (
        <View style={styles.card}>
          <Header title={`El dueño quiere confirmar que tienes a ${pet}`} />
          <Text style={styles.question}>{question.text}</Text>
          {question.answeredAt ? (
            <Text style={styles.detail}>Respondiste: “{question.answer}”</Text>
          ) : (
            // La clave deja el campo vacío si llega otra pregunta.
            <QuestionAnswer key={question.times} notice={notice} />
          )}
        </View>
      ) : null}
      {livePhoto ? (
        <View style={styles.card}>
          <Header title={`El dueño te pide una foto de ${pet} ahora`} />
          {livePhoto.answeredAt ? (
            <Text style={styles.detail}>Ya enviaste la foto con el número {livePhoto.code}.</Text>
          ) : (
            <LivePhoto key={livePhoto.times} notice={notice} code={livePhoto.code} />
          )}
        </View>
      ) : null}
    </>
  );
}

const Header = ({ title }: { title: string }) => (
  <View style={styles.header}>
    <Icon name="escudo" size={24} color={colors.verdeProfundo} />
    <Text accessibilityRole="header" style={styles.title}>
      {title}
    </Text>
  </View>
);

function QuestionAnswer({ notice }: { notice: Notice }) {
  const { busy, error, run } = useAction();
  const [answer, setAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const answerError = answer.trim() ? getNoticeTextError(answer) : 'Escribe tu respuesta';
  const send = () => {
    setSubmitted(true);
    if (!answerError) run(() => answerQuestion(notice, answer));
  };
  return (
    <>
      <TextField
        label="Tu respuesta"
        value={answer}
        onChangeText={setAnswer}
        maxLength={MAX_ANSWER}
        multiline
        autoCapitalize="sentences"
        hint="Revísala bien: después de enviarla no se puede cambiar."
        error={submitted ? answerError : null}
      />
      {error ? <FieldError>{error}</FieldError> : null}
      <Button label="Enviar respuesta" onPress={send} loading={busy} />
    </>
  );
}

function LivePhoto({ notice, code }: { notice: Notice; code: string }) {
  const { busy, error, run } = useAction();
  const [photo, setPhoto] = useState<PhotoDraft>({ path: null, uri: null });
  const [denied, setDenied] = useState(false);
  const pet = getPetName(notice.petName);
  const taken = Boolean(photo.uri ?? photo.path);

  const take = () =>
    run(async () => {
      const picked = await openPicker('camara').catch(() => {
        throw new UserError('No pudimos abrir la cámara. Intenta otra vez.');
      });
      setDenied(picked === 'sin-permiso');
      if (!picked || picked === 'sin-permiso') return;
      setPhoto({ path: null, uri: await preparePhoto(picked.uris[0]) });
    });
  const send = () =>
    run(() => sendLivePhoto(notice, photo, (path) => setPhoto({ path, uri: null })));

  return (
    <>
      <View style={styles.code}>
        <Text accessibilityLabel={`Número ${code.split('').join(' ')}`} style={styles.codeText}>
          {code}
        </Text>
        <Text style={styles.codeDetail}>
          Escribe este número grande en un papel, ponlo junto a {pet} y toma la foto con los dos.
        </Text>
      </View>
      {taken ? (
        <Photo
          path={photo.path}
          uri={photo.uri}
          label="Foto que vas a enviar"
          icon="camara"
          fit="contain"
          style={styles.photo}
        />
      ) : null}
      {denied ? (
        <FieldError>Activa la cámara en los ajustes del teléfono para tomar la foto.</FieldError>
      ) : null}
      {error ? <FieldError>{error}</FieldError> : null}
      <Note icon="ojo">Cuida que no salgan personas ni la dirección de tu casa.</Note>
      {taken ? (
        <>
          <Button label="Enviar la foto" onPress={send} loading={busy} />
          <Button label="Tomar otra" variant="texto" onPress={take} disabled={busy} />
        </>
      ) : (
        <Button
          label="Tomar la foto"
          icon={<Icon name="camara" color={colors.blanco} />}
          onPress={take}
          loading={busy}
        />
      )}
      {denied ? (
        <Button
          label="Abrir ajustes"
          variant="texto"
          onPress={() => {
            Linking.openSettings();
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: {
    flex: 1,
    fontFamily: fonts.textoFuerte,
    fontSize: 15,
    lineHeight: 20,
    color: colors.verdeProfundo,
  },
  question: { fontFamily: fonts.titulo, fontSize: 24, lineHeight: 29, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 22, color: colors.tintaSuave },
  code: {
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: 20,
    backgroundColor: colors.amarilloClaro,
    flexDirection: 'row',
    alignItems: 'center',
  },
  codeText: { fontFamily: fonts.titulo, fontSize: 44, lineHeight: 52, color: colors.tinta },
  codeDetail: {
    flex: 1,
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 21,
    color: colors.tinta,
  },
  photo: { height: 300, borderRadius: 20 },
});
