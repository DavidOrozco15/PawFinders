import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { Photo } from '@/components/photo';
import { PhotoSheet } from '@/components/photo-sheet';
import { TextField } from '@/components/text-field';
import { colors } from '@/constants/theme';
import type { PhotoDraft } from '@/lib/photos';
import { saveProfile, useProfile, type Profile } from '@/lib/profile';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';
import { cleanPhone, formatPhone, getPhoneError } from '@/lib/validation';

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
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(formatPhone(profile.phone));
  const [photoOpen, setPhotoOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameError = name.trim() ? null : 'Escribe tu nombre';
  const phoneError = getPhoneError(phone);
  const hasPhoto = Boolean(photo.uri ?? photo.path);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (!user || nameError || phoneError) return;
    setSaving(true);
    try {
      await saveProfile(
        user.uid,
        { name: name.trim(), phone: cleanPhone(phone) },
        photo,
        savedPhoto,
      );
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
          initial={name.trim().charAt(0).toUpperCase()}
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
      <TextField
        label="Nombre"
        value={name}
        onChangeText={setName}
        maxLength={60}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        error={submitted ? nameError : null}
      />
      <TextField
        label="Teléfono (opcional)"
        value={phone}
        onChangeText={setPhone}
        maxLength={20}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        error={submitted ? phoneError : null}
        hint="Nadie lo ve en tus publicaciones. Solo lo recibe la persona con quien tú lo compartas."
      />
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
        onPick={(uri) => setPhoto({ path: null, uri })}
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
