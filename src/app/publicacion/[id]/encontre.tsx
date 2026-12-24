import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, Text } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { LoadState } from '@/components/load-state';
import {
  emptyPhone,
  getPhoneDraftError,
  PhoneConsent,
  toSharedPhone,
} from '@/components/phone-consent';
import { PhotoSheet } from '@/components/photo-sheet';
import { PhotoTile } from '@/components/photo-tile';
import { PlacePicker, type Place } from '@/components/place-picker';
import { PlaceRow } from '@/components/place-row';
import { PostMissing } from '@/components/post-missing';
import { TextField } from '@/components/text-field';
import { colors, fonts } from '@/constants/theme';
import { describeCoords, getCurrentCoords, isLocationAllowed } from '@/lib/location';
import { useMyNotice } from '@/lib/notice-list';
import { getFinderShareText, getPetName } from '@/lib/notice-text';
import {
  getNoticeId,
  isNoticeLimitReached,
  MAX_NOTICES,
  NoticeLimitError,
  sendNotice,
} from '@/lib/notices';
import type { PhotoDraft } from '@/lib/photos';
import { usePost, type Post } from '@/lib/posts';
import { useProfile } from '@/lib/profile';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';
import { getNoticeTextError } from '@/lib/validation';

/** CON-03: "Encontré esta mascota". */
export default function EncontreScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  const { data: notice, failed: noticeFailed } = useMyNotice(id);
  // Al enviarlo, el formulario pasa por su cuenta a la confirmación.
  const [sending, setSending] = useState(false);

  if (!post || !uid) return <PostMissing loaded={post === null} failed={failed} />;
  if (notice && !sending) {
    return <Redirect href={{ pathname: '/aviso/[id]', params: { id: notice.id } }} />;
  }
  if (notice === undefined) return <NoticeLoading failed={noticeFailed} />;
  if ((post.ownerId === uid || post.status !== 'perdida') && !sending) {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <NoticeForm uid={uid} post={post} sending={sending} onSending={setSending} />;
}

function NoticeLoading({ failed }: { failed: boolean }) {
  const router = useRouter();
  return (
    <AccountScreen back={{ cerrar: true, onPress: () => router.back() }}>
      <LoadState failed={failed} />
    </AccountScreen>
  );
}

type NoticeFormProps = {
  uid: string;
  post: Post;
  sending: boolean;
  onSending: (sending: boolean) => void;
};

function NoticeForm({ uid, post, sending, onSending }: NoticeFormProps) {
  const router = useRouter();
  const { data: profile } = useProfile();
  const [photo, setPhoto] = useState<PhotoDraft>({ path: null, uri: null });
  const [place, setPlace] = useState<Place>({ location: null, place: '', placeEdited: false });
  const [locating, setLocating] = useState(false);
  const [isCurrent, setIsCurrent] = useState(false);
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState(emptyPhone);
  const [open, setOpen] = useState<'foto' | 'lugar' | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [limited, setLimited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** La persona ya marcó un lugar: la ubicación que llegue después no lo cambia. */
  const placeTouched = useRef(false);

  const name = getPetName(post.name);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  useEffect(() => {
    let active = true;
    isNoticeLimitReached(uid).then((reached) => active && reached && setLimited(true));
    const locate = async () => {
      if (!(await isLocationAllowed()) || !active) return;
      setLocating(true);
      try {
        const location = await getCurrentCoords();
        if (!active || placeTouched.current) return;
        setPlace({ location, place: '', placeEdited: false });
        setIsCurrent(true);
        const found = await describeCoords(location);
        if (active && found && !placeTouched.current) {
          setPlace((current) => ({ ...current, place: found }));
        }
      } catch {
        // Sin el GPS, la persona marca el lugar en el mapa.
      } finally {
        if (active) setLocating(false);
      }
    };
    locate();
    return () => {
      active = false;
    };
  }, [uid]);

  const text = getFinderShareText(post.name);
  const noteError = getNoticeTextError(note);
  const phoneError = getPhoneDraftError(phone);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    const { location } = place;
    if (!location || noteError || phoneError) return;
    onSending(true);
    try {
      await sendNotice(
        uid,
        post,
        {
          finderName: (profile?.name ?? '').trim(),
          photo,
          location,
          place: place.place.trim(),
          note: note.trim(),
          contact: toSharedPhone(phone, text),
        },
        (path) => setPhoto({ path, uri: null }),
      );
      router.replace({ pathname: '/aviso/[id]', params: { id: getNoticeId(post.id, uid) } });
    } catch (cause) {
      if (cause instanceof NoticeLimitError) setLimited(true);
      else setError(getSaveErrorMessage(cause));
      onSending(false);
    }
  };

  if (limited) {
    return (
      <AccountScreen
        back={{ cerrar: true, onPress: goBack }}
        footer={<Button label={`Volver a ${name}`} onPress={goBack} />}>
        <Hero icon="reloj" title={`Ya enviaste ${MAX_NOTICES} avisos hoy`} color={colors.amarillo}>
          Es el máximo por día, para que los dueños solo reciban avisos reales. Podrás enviar otro
          mañana.
        </Hero>
      </AccountScreen>
    );
  }

  const hasPhoto = Boolean(photo.uri ?? photo.path);
  return (
    <AccountScreen
      title={`${post.name || 'Esta mascota'} está conmigo`}
      back={{ cerrar: true, onPress: goBack }}
      footer={
        <>
          {submitted && (!place.location || noteError || phoneError) ? (
            <FieldError>
              {place.location ? 'Revisa los campos marcados en rojo' : 'Falta marcar dónde estás'}
            </FieldError>
          ) : null}
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Enviar aviso" onPress={submit} loading={sending} />
          <Text style={styles.privacy}>
            Solo el dueño verá tu nombre, la foto, el lugar y la nota.
          </Text>
        </>
      }>
      <PhotoTile
        photo={photo}
        label="Foto del aviso"
        reason={`Una foto ayuda al dueño a confirmar que es ${post.name || 'su mascota'}. Es opcional.`}
        onPress={() => setOpen('foto')}
      />

      <PlaceRow
        title={isCurrent ? 'Tu ubicación actual' : locating ? 'Buscándote…' : '¿Dónde está ahora?'}
        details={[
          place.place.trim() ||
            (place.location ? 'Punto marcado en el mapa' : 'Márcalo en el mapa'),
        ]}
        marked={place.location !== null}
        label={place.location ? 'Cambiar el lugar' : 'Marcar el lugar'}
        locating={locating}
        onPress={() => setOpen('lugar')}
      />

      <TextField
        label="Nota corta"
        value={note}
        onChangeText={setNote}
        maxLength={300}
        multiline
        autoCapitalize="sentences"
        placeholder="Está bien. Lo puedo cuidar hasta las 6."
        error={noteError}
      />

      <PhoneConsent value={phone} onChange={setPhone} text={text} showError={submitted} />

      <PhotoSheet
        visible={open === 'foto'}
        reason="Muéstrale al dueño cómo está su mascota."
        onClose={() => setOpen(null)}
        onPick={(uri) => setPhoto({ path: null, uri })}
        onRemove={hasPhoto ? () => setPhoto({ path: null, uri: null }) : undefined}
      />
      <Modal visible={open === 'lugar'} animationType="slide" onRequestClose={() => setOpen(null)}>
        <PlaceSheet
          value={place}
          onClose={() => setOpen(null)}
          onSave={(next) => {
            placeTouched.current = true;
            setPlace(next);
            setIsCurrent(false);
            setOpen(null);
          }}
        />
      </Modal>
    </AccountScreen>
  );
}

type PlaceSheetProps = { value: Place; onClose: () => void; onSave: (value: Place) => void };

/** Trabaja sobre una copia: al volver sin guardar, el aviso conserva su lugar. */
function PlaceSheet({ value, onClose, onSave }: PlaceSheetProps) {
  const [draft, setDraft] = useState(value);
  const [submitted, setSubmitted] = useState(false);
  return (
    <AccountScreen
      title="¿Dónde está ahora?"
      back={{ onPress: onClose }}
      footer={
        <>
          {submitted && !draft.location ? (
            <FieldError>Mueve el mapa hasta donde estás</FieldError>
          ) : null}
          <Button
            label="Usar este lugar"
            onPress={() => {
              setSubmitted(true);
              if (draft.location && !getNoticeTextError(draft.place)) onSave(draft);
            }}
          />
        </>
      }>
      <PlacePicker
        value={draft}
        onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
        onSuggestPlace={(place) =>
          setDraft((current) => (current.placeEdited ? current : { ...current, place }))
        }
        mapLabel="Mapa para marcar dónde está"
        hint="Mueve el mapa hasta donde está la mascota."
        reason="aviso"
        getTextError={getNoticeTextError}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  privacy: {
    fontFamily: fonts.textoSemi,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.tintaSuave,
  },
});
