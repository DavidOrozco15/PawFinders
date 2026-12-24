import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import {
  emptyPhone,
  getPhoneDraftError,
  PhoneConsent,
  toSharedPhone,
} from '@/components/phone-consent';
import { Photo } from '@/components/photo';
import { PhotoSheet } from '@/components/photo-sheet';
import { PostMissing } from '@/components/post-missing';
import { TextField } from '@/components/text-field';
import { Tip } from '@/components/tip';
import { colors, fonts, spacing } from '@/constants/theme';
import { useMyClaim } from '@/lib/claim-list';
import { CLAIM_SHARE_TEXT } from '@/lib/claim-text';
import {
  ClaimLimitError,
  getClaimId,
  isClaimLimitReached,
  MAX_CLAIMS,
  sendClaim,
} from '@/lib/claims';
import { matchSex } from '@/lib/pet-text';
import { usePets } from '@/lib/pets';
import type { PhotoDraft } from '@/lib/photos';
import { usePost, type Post } from '@/lib/posts';
import { useProfile } from '@/lib/profile';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';
import { getNoticeTextError } from '@/lib/validation';

/** CON-06: "Es mi mascota". */
export default function ReclamarScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  const { data: claim, failed: claimFailed } = useMyClaim(id);
  // Al enviarlo, el formulario pasa por su cuenta a la confirmación.
  const [sending, setSending] = useState(false);

  if (!post || !uid) return <PostMissing loaded={post === null} failed={failed} />;
  if (claim && !sending) {
    return <Redirect href={{ pathname: '/reclamo/[id]', params: { id: claim.id } }} />;
  }
  if (claim === undefined) {
    return (
      <AccountScreen back={{ cerrar: true, onPress: () => router.back() }}>
        <LoadState failed={claimFailed} />
      </AccountScreen>
    );
  }
  if ((post.ownerId === uid || post.status !== 'encontrada') && !sending) {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <ClaimForm uid={uid} post={post} sending={sending} onSending={setSending} />;
}

type ClaimFormProps = {
  uid: string;
  post: Post;
  sending: boolean;
  onSending: (sending: boolean) => void;
};

function ClaimForm({ uid, post, sending, onSending }: ClaimFormProps) {
  const router = useRouter();
  const { data: profile } = useProfile();
  const { data: pets = [] } = usePets();
  const [sign, setSign] = useState('');
  const [photo, setPhoto] = useState<PhotoDraft>({ path: null, uri: null });
  const [phone, setPhone] = useState(emptyPhone);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [limited, setLimited] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    isClaimLimitReached(uid).then((reached) => active && reached && setLimited(true));
    return () => {
      active = false;
    };
  }, [uid]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  /** La seña de la ficha se guardó para esto. Solo se usa si la persona la toca. */
  const known = pets.filter(({ species, secretSign }) => species === post.species && secretSign);
  const signError =
    getNoticeTextError(sign) ?? (submitted && !sign.trim() ? 'Escribe la seña' : null);
  const phoneError = getPhoneDraftError(phone);
  const hasPhoto = Boolean(photo.uri ?? photo.path);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (!sign.trim() || signError || phoneError) return;
    onSending(true);
    try {
      await sendClaim(
        uid,
        post,
        {
          claimantName: (profile?.name ?? '').trim(),
          sign: sign.trim(),
          photo,
          contact: toSharedPhone(phone, CLAIM_SHARE_TEXT),
        },
        (path) => setPhoto({ path, uri: null }),
      );
      router.replace({ pathname: '/reclamo/[id]', params: { id: getClaimId(post.id, uid) } });
    } catch (cause) {
      if (cause instanceof ClaimLimitError) setLimited(true);
      else setError(getSaveErrorMessage(cause));
      onSending(false);
    }
  };

  if (limited) {
    return (
      <AccountScreen
        back={{ cerrar: true, onPress: goBack }}
        footer={<Button label="Volver" onPress={goBack} />}>
        <Hero icon="reloj" title={`Ya enviaste ${MAX_CLAIMS} reclamos hoy`} color={colors.amarillo}>
          Es el máximo por día, para que nadie reclame mascotas al azar. Podrás enviar otro mañana.
        </Hero>
      </AccountScreen>
    );
  }

  return (
    <AccountScreen
      title={`Cuéntanos que es ${matchSex(post.sex, 'tuya')}`}
      back={{ cerrar: true, onPress: goBack }}
      footer={
        <>
          {submitted && (signError || phoneError) ? (
            <FieldError>Revisa los campos marcados en rojo</FieldError>
          ) : null}
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Enviar" onPress={submit} loading={sending} />
          <Text style={styles.privacy}>
            Solo quien {matchSex(post.sex, 'la')} cuida verá tu nombre, la seña y la foto.
          </Text>
        </>
      }>
      <Tip icon="escudo" color={colors.turquesaClaro}>
        La persona que {matchSex(post.sex, 'la')} cuida compara tu respuesta con la seña que guardó.
      </Tip>
      <View style={styles.sign}>
        <TextField
          label="Una seña que no se ve en la foto"
          value={sign}
          onChangeText={setSign}
          maxLength={300}
          multiline
          autoCapitalize="sentences"
          placeholder="Tiene una mancha blanca en la pata de atrás."
          error={signError}
        />
        {known
          .filter(({ secretSign }) => secretSign !== sign)
          .map((pet) => (
            <Button
              key={pet.id}
              label={`Usar la seña de ${pet.name}`}
              variant="suave"
              onPress={() => setSign(pet.secretSign)}
            />
          ))}
      </View>
      <View style={styles.photos}>
        <Photo
          path={post.photoPath}
          label="Foto de la mascota encontrada"
          icon="huella"
          iconSize={56}
          style={styles.photo}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasPhoto ? 'Cambiar foto' : 'Agregar una foto tuya con la mascota'}
          onPress={() => setPhotoOpen(true)}
          style={styles.photo}>
          {hasPhoto ? (
            <Photo
              path={photo.path}
              uri={photo.uri}
              label="Foto tuya con la mascota"
              icon="huella"
              style={styles.fill}
            />
          ) : (
            <View style={[styles.fill, styles.add]}>
              <Icon name="galeria" size={30} />
              <Text style={styles.addText}>
                Foto tuya con {post.sex === 'macho' ? 'él' : 'ella'}
              </Text>
              <Text style={styles.optional}>Opcional</Text>
            </View>
          )}
        </Pressable>
      </View>
      <PhoneConsent
        value={phone}
        onChange={setPhone}
        text={CLAIM_SHARE_TEXT}
        showError={submitted}
      />

      <PhotoSheet
        visible={photoOpen}
        reason="Una foto de antes, donde salgan juntos, ayuda a comprobar que es tu mascota."
        onClose={() => setPhotoOpen(false)}
        onPick={(uri) => setPhoto({ path: null, uri })}
        onRemove={hasPhoto ? () => setPhoto({ path: null, uri: null }) : undefined}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  sign: { gap: 10 },
  photos: { flexDirection: 'row', gap: spacing.sm },
  photo: { flex: 1, height: 140, borderRadius: 26 },
  fill: { flex: 1, borderRadius: 26 },
  add: {
    padding: spacing.xs,
    gap: 4,
    backgroundColor: colors.turquesa,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {
    fontFamily: fonts.textoFuerte,
    fontSize: 15,
    textAlign: 'center',
    color: colors.tinta,
  },
  optional: { fontFamily: fonts.textoSemi, fontSize: 14, color: colors.tinta },
  privacy: {
    fontFamily: fonts.textoSemi,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.tintaSuave,
  },
});
