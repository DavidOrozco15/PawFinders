import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { FieldError } from '@/components/field-error';
import { PhotosField } from '@/components/photos-field';
import { TextField } from '@/components/text-field';
import { spacing } from '@/constants/theme';
import { sexOptions, speciesOptions } from '@/lib/pet-text';
import { hasPhoto, updateDraft, usePostDraft } from '@/lib/post-draft';
import { getPublicTextError } from '@/lib/validation';

/** PUB-02, paso 1. Solo la foto y la especie son obligatorias. */
export default function DatosScreen() {
  const router = useRouter();
  /** Con `volver`, la persona viene a corregir desde el paso 3. */
  const { volver } = useLocalSearchParams<{ volver?: string }>();
  const { loaded, draft } = usePostDraft();
  const [submitted, setSubmitted] = useState(false);
  if (!draft) return loaded ? <Redirect href="/publicar/mascota" /> : null;

  const withPhoto = hasPhoto(draft);
  const missing = [withPhoto ? null : 'la foto', draft.species ? null : 'la especie'].filter(
    Boolean,
  );
  const breedError = getPublicTextError(draft.breed);
  const colorError = getPublicTextError(draft.color);
  const nameError = getPublicTextError(draft.name);

  const submit = () => {
    setSubmitted(true);
    if (missing.length > 0 || breedError || colorError || nameError) return;
    if (volver) router.back();
    else router.push('/publicar/lugar');
  };

  return (
    <AccountScreen
      title="Tu mascota"
      back={{ onPress: () => router.back() }}
      step={{ current: 1, total: 3 }}
      footer={
        <>
          {submitted && missing.length > 0 ? (
            <FieldError>{`Para seguir falta ${missing.join(' y ')}.`}</FieldError>
          ) : null}
          <Button label="Seguir" onPress={submit} />
        </>
      }>
      <PhotosField
        photos={draft.photos}
        onChange={(photos) => updateDraft({ photos, uploadedPhotos: [] })}
        label="Foto de tu mascota"
        reason="Una foto clara es lo que más ayuda a reconocer a una mascota."
        required
        error={submitted && !withPhoto ? 'Agrega una foto de tu mascota' : null}
      />
      <Chips
        label="Especie"
        options={speciesOptions}
        value={draft.species}
        onChange={(species) => updateDraft({ species })}
        error={submitted && !draft.species ? 'Elige una especie' : null}
      />
      <View style={styles.row}>
        <View style={styles.column}>
          <TextField
            label={draft.species === 'otra' ? '¿Qué animal es?' : 'Raza'}
            value={draft.breed}
            onChangeText={(breed) => updateDraft({ breed })}
            maxLength={60}
            autoCapitalize="sentences"
            placeholder={draft.species === 'otra' ? 'Conejo, loro…' : 'Si la sabes'}
            error={breedError}
          />
        </View>
        <View style={styles.column}>
          <TextField
            label="Color"
            value={draft.color}
            onChangeText={(color) => updateDraft({ color })}
            maxLength={60}
            autoCapitalize="sentences"
            placeholder="Dorado…"
            error={colorError}
          />
        </View>
      </View>
      <TextField
        label="Nombre (opcional)"
        value={draft.name}
        onChangeText={(name) => updateDraft({ name })}
        maxLength={40}
        autoCapitalize="words"
        error={nameError}
      />
      <Chips
        label="Sexo (opcional)"
        options={sexOptions}
        value={draft.sex}
        onChange={(sex) => updateDraft({ sex })}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  column: { flex: 1 },
});
