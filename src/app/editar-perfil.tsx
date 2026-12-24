import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { PersonalFields, readPersonal, toPersonalDraft } from '@/components/personal-fields';
import { Photo } from '@/components/photo';
import { PhotoSheet } from '@/components/photo-sheet';
import { TextField } from '@/components/text-field';
import { colors } from '@/constants/theme';
import { saveProfile } from '@/lib/personal-data';
import type { PhotoDraft } from '@/lib/photos';
import { useProfile, type Profile } from '@/lib/profile';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';

/** PER-01. */
export default function EditarPerfilScreen() {
  const router = useRouter();
  const { data: profile, failed } = useProfile();
  if (profile) return <ProfileForm profile={profile} />;
  return (
    <AccountScreen title="Editar perfil" back={{ onPress: () => router.back() }}>
      <LoadState failed={failed} />
    </AccountScreen>
  );
}

function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { user } = useSession();
  // La foto con la que se abrió el formulario: al guardar otra, esta se borra.
  const [savedPhoto] = useState(profile.photoPath);
  const [photo, setPhoto] = useState<PhotoDraft>({ path: savedPhoto, uri: null });
  const [draft, setDraft] = useState(() => toPersonalDraft(profile));
  const [photoOpen, setPhotoOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasPhoto = Boolean(photo.uri ?? photo.path);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    const data = readPersonal(draft);
    if (!user || !data) return;
    setSaving(true);
    try {
      await saveProfile(user.uid, data, photo, savedPhoto);
      router.back();
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
      setSaving(false);
    }
  };

  return (
    <AccountScreen
      title="Editar perfil"
      back={{ onPress: () => router.back() }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Guardar cambios" onPress={submit} loading={saving} />
        </>
      }>
      <View style={styles.photoRow}>
        <Photo
          path={photo.path}
          uri={photo.uri}
          label="Tu foto"
          icon="perfil"
          initial={draft.name.trim().charAt(0).toUpperCase()}
          iconSize={42}
          style={styles.photo}
        />
        <View style={styles.photoButton}>
          <Button
            label={hasPhoto ? 'Cambiar foto' : 'Agregar foto'}
            variant="suave"
            icon={<Icon name="camara" />}
            onPress={() => setPhotoOpen(true)}
          />
        </View>
      </View>
      <PersonalFields value={draft} onChange={setDraft} showErrors={submitted} />
      <TextField
        label="Correo electrónico"
        value={user?.email}
        editable={false}
        hint="Por ahora el correo no se puede cambiar."
      />

      <PhotoSheet
        visible={photoOpen}
        reason="Tu foto es opcional y ayuda a que te reconozcan."
        onClose={() => setPhotoOpen(false)}
        onPick={([uri]) => setPhoto({ path: null, uri })}
        onRemove={hasPhoto ? () => setPhoto({ path: null, uri: null }) : undefined}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: { width: 92, height: 92, borderRadius: 32, backgroundColor: colors.amarillo },
  photoButton: { flex: 1 },
});
