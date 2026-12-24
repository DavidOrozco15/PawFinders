import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { DateTimeField } from '@/components/date-time-field';
import { FieldError } from '@/components/field-error';
import { Note } from '@/components/note';
import { PhotoSheet } from '@/components/photo-sheet';
import { PhotoTile } from '@/components/photo-tile';
import { PlacePicker, type Place } from '@/components/place-picker';
import { PostMissing } from '@/components/post-missing';
import { TextField } from '@/components/text-field';
import { colors, spacing } from '@/constants/theme';
import { getPetName } from '@/lib/notice-text';
import { matchSex } from '@/lib/pet-text';
import type { PhotoDraft } from '@/lib/photos';
import { usePost, type Post } from '@/lib/posts';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';
import {
  createSightingId,
  isSightingLimitReached,
  MAX_SIGHTINGS,
  sendSighting,
  SightingLimitError,
  type Direction,
} from '@/lib/sightings';
import { getDirectionOptions } from '@/lib/trail';
import { getSightingTextError } from '@/lib/validation';

/** CON-02: "La vi". */
export default function ViScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  if (!post || !uid) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.ownerId === uid || post.status !== 'perdida') {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <SightingForm uid={uid} post={post} />;
}

const whenOptions = [
  { value: 'ahora', label: 'Ahora' },
  { value: 'hora', label: 'Hace 1 hora' },
  { value: 'otra', label: 'A otra hora' },
] as const;

type When = (typeof whenOptions)[number]['value'];

const HOUR = 60 * 60 * 1000;

/** La hora se calcula al enviar: "Ahora" es cuando la persona toca el botón. */
const getSeenAt = (when: When, chosen: Date) =>
  when === 'otra' ? chosen : new Date(Date.now() - (when === 'hora' ? HOUR : 0));

const isFuture = (date: Date) => date.getTime() > Date.now();

function SightingForm({ uid, post }: { uid: string; post: Post }) {
  const router = useRouter();
  // No cambia entre intentos, para no enviar la misma pista dos veces.
  const [sightingId] = useState(createSightingId);
  const [place, setPlace] = useState<Place>({ location: null, place: '', placeEdited: false });
  const [when, setWhen] = useState<When>('ahora');
  const [chosen, setChosen] = useState(() => new Date());
  const [direction, setDirection] = useState<Direction | 'no-se'>('no-se');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<PhotoDraft>({ path: null, uri: null });
  const [photoOpen, setPhotoOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [limited, setLimited] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = getPetName(post.name);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  useEffect(() => {
    let active = true;
    isSightingLimitReached(uid).then((reached) => active && reached && setLimited(true));
    return () => {
      active = false;
    };
  }, [uid]);

  const noteError = getSightingTextError(note);
  const placeError = getSightingTextError(place.place);
  const future = when === 'otra' && isFuture(chosen);
  const problem = !place.location
    ? `Falta marcar en el mapa dónde ${matchSex(post.sex, 'la')} viste`
    : noteError || placeError || future
      ? 'Revisa los campos marcados en rojo'
      : null;

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    const seenAt = getSeenAt(when, chosen);
    if (!place.location || problem || isFuture(seenAt)) return;
    setSending(true);
    try {
      await sendSighting(
        uid,
        post,
        {
          id: sightingId,
          location: place.location,
          place: place.place.trim(),
          seenAt,
          direction: direction === 'no-se' ? null : direction,
          note: note.trim(),
          photo,
        },
        (path) => setPhoto({ path, uri: null }),
      );
      router.replace({ pathname: '/pista/[id]', params: { id: sightingId, nueva: '1' } });
    } catch (cause) {
      if (cause instanceof SightingLimitError) setLimited(true);
      else setError(getSaveErrorMessage(cause));
      setSending(false);
    }
  };

  if (limited) {
    return (
      <AccountScreen
        back={{ cerrar: true, onPress: goBack }}
        footer={<Button label={`Volver a ${name}`} onPress={goBack} />}>
        <Hero
          icon="reloj"
          title={`Ya enviaste ${MAX_SIGHTINGS} pistas hoy`}
          color={colors.amarillo}>
          Es el máximo por día, para que los dueños solo reciban pistas reales. Podrás enviar otra
          mañana.
        </Hero>
      </AccountScreen>
    );
  }

  return (
    <AccountScreen
      title={`¿Dónde viste a ${name}?`}
      back={{ cerrar: true, onPress: goBack }}
      footer={
        <>
          {submitted && problem ? <FieldError>{problem}</FieldError> : null}
          {error ? <FieldError>{error}</FieldError> : null}
          <Note icon="candado">
            Solo el dueño verá la pista. No le mostramos tu nombre ni tu teléfono.
          </Note>
          <Button label="Enviar pista" onPress={submit} loading={sending} />
        </>
      }>
      <PlacePicker
        value={place}
        onChange={(changes) => setPlace((current) => ({ ...current, ...changes }))}
        onSuggestPlace={(found) =>
          setPlace((current) => (current.placeEdited ? current : { ...current, place: found }))
        }
        start={post.location}
        mapLabel={`Mapa para marcar dónde ${matchSex(post.sex, 'la')} viste`}
        hint={`Mueve el mapa hasta donde ${matchSex(post.sex, 'la')} viste. Abre donde se perdió.`}
        reason="pista"
        getTextError={getSightingTextError}
      />

      <View style={styles.group}>
        <Chips
          label="¿Cuándo?"
          options={whenOptions}
          value={when}
          onChange={(value) => value && setWhen(value)}
          required
        />
        {when === 'otra' ? (
          <View style={styles.when}>
            <DateTimeField label="Día" mode="date" value={chosen} onChange={setChosen} />
            <DateTimeField
              label="Hora aproximada"
              mode="time"
              value={chosen}
              onChange={setChosen}
            />
          </View>
        ) : null}
        {future ? <FieldError>Esa hora todavía no ha llegado</FieldError> : null}
      </View>

      <Chips
        label="¿Hacia dónde iba?"
        options={getDirectionOptions(post.sex)}
        value={direction}
        onChange={(value) => value && setDirection(value)}
        required
      />

      <PhotoTile
        photo={photo}
        label="Foto de la pista"
        reason={`Si le tomaste una foto, agrégala: ayuda al dueño a saber si es ${name}. Es opcional.`}
        onPress={() => setPhotoOpen(true)}
      />

      <TextField
        label="Nota (opcional)"
        value={note}
        onChangeText={setNote}
        maxLength={300}
        multiline
        autoCapitalize="sentences"
        placeholder="Iba por el andén, cerca de la panadería."
        error={noteError}
      />

      <PhotoSheet
        visible={photoOpen}
        reason="Le ayuda al dueño a saber si es su mascota. No te acerques si se asusta."
        onClose={() => setPhotoOpen(false)}
        onPick={([uri]) => setPhoto({ path: null, uri })}
        onRemove={(photo.uri ?? photo.path) ? () => setPhoto({ path: null, uri: null }) : undefined}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  when: { flexDirection: 'row', gap: spacing.sm },
});
