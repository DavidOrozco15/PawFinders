import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { capitalize, describeDelay, getFinderName, getPetName } from '@/lib/notice-text';
import type { Notice } from '@/lib/notices';
import { askPhoto, askQuestion, MAX_PROOFS, MAX_QUESTION } from '@/lib/proofs';
import { describeElapsed } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';
import { getNoticeTextError } from '@/lib/validation';

type ProofRequestProps = {
  notice: Notice;
  /** Con el caso cerrado se ven las respuestas, pero ya no se pide nada. */
  active: boolean;
  /** Seña de la ficha de la mascota. Vacía si no tiene. */
  secretSign: string;
};

const canAsk = (proof: { times: number; answeredAt: Date | null } | null) =>
  !proof || (proof.answeredAt !== null && proof.times < MAX_PROOFS);

/** Escudo contra estafas: el dueño comprueba que quien avisó de verdad tiene a su mascota. */
export function ProofRequest({ notice, active, secretSign }: ProofRequestProps) {
  const now = useNow();
  const [open, setOpen] = useState<'pregunta' | 'foto' | null>(null);
  const { question, livePhoto } = notice;
  const who = getFinderName(notice);
  const answered = question?.answeredAt || livePhoto?.answeredAt;
  const close = () => setOpen(null);
  if (!active && !question && !livePhoto) return null;

  return (
    <View style={styles.box}>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          Comprueba que está con {who}
        </Text>
        {question || livePhoto ? null : (
          <Text style={styles.detail}>Hazlo antes de llamar o de compartir tu número.</Text>
        )}
      </View>

      {question ? (
        <View style={styles.proof}>
          <Text style={styles.label}>Preguntaste: “{question.text}”</Text>
          {question.answeredAt ? (
            <>
              <Text style={styles.answer}>“{question.answer}”</Text>
              <Text style={styles.detail}>
                Respondió {describeDelay(question.askedAt, question.answeredAt)}.
                {secretSign ? ` En la ficha guardaste: “${secretSign}”.` : ''}
              </Text>
            </>
          ) : (
            <Text style={styles.detail}>
              Esperando su respuesta. Preguntaste {describeElapsed(question.askedAt, now)}.
            </Text>
          )}
        </View>
      ) : null}

      {livePhoto ? (
        <View style={styles.proof}>
          <Text style={styles.label}>
            Foto con el número <Text style={styles.code}>{livePhoto.code}</Text>
          </Text>
          {livePhoto.answeredAt ? (
            <>
              <Photo
                path={livePhoto.photoPath}
                label={`Foto del momento que envió ${who}`}
                icon="camara"
                fit="contain"
                style={styles.photo}
              />
              <Text style={styles.detail}>
                La envió {describeDelay(livePhoto.askedAt, livePhoto.answeredAt)}.
              </Text>
            </>
          ) : (
            <Text style={styles.detail}>
              Esperando la foto. La pediste {describeElapsed(livePhoto.askedAt, now)}.
            </Text>
          )}
        </View>
      ) : null}

      {answered && active ? (
        <Tip icon="ojo">
          <Strong>¿Te convence?</Strong> Si la respuesta no coincide, el número no se ve o la foto
          parece retocada, no compartas tu número.
        </Tip>
      ) : null}
      {active && canAsk(question) ? (
        <Button
          label={question ? 'Hacer otra pregunta' : 'Hacerle una pregunta'}
          variant="suave"
          onPress={() => setOpen('pregunta')}
        />
      ) : null}
      {active && canAsk(livePhoto) ? (
        <Button
          label={livePhoto ? 'Pedir otra foto' : 'Pedir una foto de ahora'}
          variant="suave"
          onPress={() => setOpen('foto')}
        />
      ) : null}

      <Sheet visible={open === 'pregunta'} onClose={close} closeLabel="Cerrar sin preguntar">
        <QuestionForm notice={notice} secretSign={secretSign} onClose={close} />
      </Sheet>
      <Sheet visible={open === 'foto'} onClose={close} closeLabel="Cerrar sin pedir la foto">
        <PhotoForm notice={notice} onClose={close} />
      </Sheet>
    </View>
  );
}

const ideas = [
  '¿Lleva collar? ¿Cómo es?',
  '¿Cómo tiene la cola?',
  '¿Qué marca tiene en la barriga?',
];

type FormProps = { notice: Notice; onClose: () => void };

function QuestionForm({ notice, secretSign, onClose }: FormProps & { secretSign: string }) {
  const { busy, error, run } = useAction();
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const textError = text.trim() ? getNoticeTextError(text) : 'Escribe tu pregunta';

  const send = async () => {
    setSubmitted(true);
    if (!textError && (await run(() => askQuestion(notice, text)))) onClose();
  };

  return (
    <>
      <Text accessibilityRole="header" style={styles.sheetTitle}>
        Pregunta algo que solo sepa quien tiene a {getPetName(notice.petName)}
      </Text>
      <TextField
        label="Tu pregunta"
        value={text}
        onChangeText={setText}
        maxLength={MAX_QUESTION}
        multiline
        autoCapitalize="sentences"
        error={submitted ? textError : null}
      />
      <View style={styles.ideas}>
        {ideas.map((idea) => (
          <Press
            key={idea}
            accessibilityRole="button"
            accessibilityLabel={`Usar: ${idea}`}
            onPress={() => setText(idea)}
            style={styles.idea}>
            <Text style={styles.ideaText}>{idea}</Text>
          </Press>
        ))}
      </View>
      <Tip icon="candado">
        No digas la respuesta ni preguntes por algo que se vea en tu reporte.
        {secretSign ? ` En la ficha guardaste: “${secretSign}”. Solo tú la ves.` : ''}
      </Tip>
      {error ? <FieldError>{error}</FieldError> : null}
      <Button label="Enviar pregunta" onPress={send} loading={busy} />
      <Button label="Ahora no" variant="texto" onPress={onClose} disabled={busy} />
    </>
  );
}

function PhotoForm({ notice, onClose }: FormProps) {
  const { busy, error, run } = useAction();
  const send = async () => {
    if (await run(() => askPhoto(notice))) onClose();
  };
  return (
    <>
      <Text accessibilityRole="header" style={styles.sheetTitle}>
        Pídele una foto de este momento
      </Text>
      <Text style={styles.text}>
        {capitalize(getFinderName(notice))} verá un número de tres cifras. Debe escribirlo en un
        papel y tomar una foto donde salgan el papel y {getPetName(notice.petName)}.
      </Text>
      <Tip icon="camara">
        La app le abre la cámara, no la galería. Así es más difícil enviarte una foto copiada de tu
        reporte o hecha con inteligencia artificial.
      </Tip>
      {error ? <FieldError>{error}</FieldError> : null}
      <Button label="Pedir la foto" onPress={send} loading={busy} />
      <Button label="Ahora no" variant="texto" onPress={onClose} disabled={busy} />
    </>
  );
}

const styles = StyleSheet.create({
  box: { padding: spacing.md, gap: spacing.sm, borderRadius: 24, backgroundColor: colors.hueso },
  title: { fontFamily: fonts.titulo, fontSize: 19, lineHeight: 24, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 21, color: colors.tintaSuave },
  proof: { padding: 14, gap: 6, borderRadius: 18, backgroundColor: colors.blanco },
  label: { fontFamily: fonts.textoFuerte, fontSize: 15, lineHeight: 21, color: colors.tinta },
  code: { fontFamily: fonts.titulo, fontSize: 19, color: colors.verdeProfundo },
  answer: { fontFamily: fonts.titulo, fontSize: 19, lineHeight: 25, color: colors.tinta },
  photo: { height: 260, borderRadius: 14 },
  sheetTitle: { fontFamily: fonts.titulo, fontSize: 25, lineHeight: 30, color: colors.tinta },
  text: { fontFamily: fonts.textoSemi, fontSize: 16, lineHeight: 23, color: colors.tinta },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radius.boton,
    backgroundColor: colors.turquesaClaro,
    justifyContent: 'center',
  },
  ideaText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
});
