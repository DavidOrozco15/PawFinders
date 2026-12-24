import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { PhotoSheet } from '@/components/photo-sheet';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getAge } from '@/lib/pet-text';
import { createPetId, deletePet, savePet, type Pet, type Sex, type Species } from '@/lib/pets';
import type { PhotoDraft } from '@/lib/photos';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';
import { getAgeError, getMicrochipError } from '@/lib/validation';

const speciesOptions = [
  { value: 'perro', label: 'Perro' },
  { value: 'gato', label: 'Gato' },
  { value: 'otra', label: 'Otra' },
] as const;
const sexOptions = [
  { value: 'macho', label: 'Macho' },
  { value: 'hembra', label: 'Hembra' },
] as const;
const yesNoOptions = [
  { value: true, label: 'Sí' },
  { value: false, label: 'No' },
] as const;

/** PER-02: crea o edita una ficha. Solo el nombre y la especie son obligatorios. */
export function PetForm({ pet }: { pet?: Pet }) {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  // El mismo identificador en cada intento evita fichas repetidas si la conexión falla.
  const [id] = useState(() => pet?.id ?? createPetId(uid));
  const savedPhoto = pet?.photoPath ?? null;

  const [photo, setPhoto] = useState<PhotoDraft>({ path: savedPhoto, uri: null });
  const [name, setName] = useState(pet?.name ?? '');
  const [species, setSpecies] = useState<Species | null>(pet?.species ?? null);
  const [breed, setBreed] = useState(pet?.breed ?? '');
  const [color, setColor] = useState(pet?.color ?? '');
  const [sex, setSex] = useState<Sex | null>(pet?.sex ?? null);
  const [age, setAge] = useState(pet?.birthYear ? String(getAge(pet.birthYear)) : '');
  const [marks, setMarks] = useState(pet?.marks ?? '');
  const [secretSign, setSecretSign] = useState(pet?.secretSign ?? '');
  const [microchip, setMicrochip] = useState(pet?.microchip ?? '');
  const [neutered, setNeutered] = useState<boolean | null>(pet?.neutered ?? null);
  const [allergies, setAllergies] = useState(pet?.allergies ?? '');

  const [photoOpen, setPhotoOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState<'guardar' | 'eliminar' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nameError = name.trim() ? null : 'Escribe el nombre de tu mascota';
  const speciesError = species ? null : 'Elige una especie';
  const ageError = getAgeError(age);
  const microchipError = getMicrochipError(microchip);
  const invalid = Boolean(nameError || ageError || microchipError);
  const hasPhoto = Boolean(photo.uri ?? photo.path);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (invalid || !species) return;
    setBusy('guardar');
    try {
      await savePet(
        uid,
        id,
        {
          name: name.trim(),
          species,
          breed: breed.trim(),
          color: color.trim(),
          sex,
          birthYear: age.trim() ? new Date().getFullYear() - Number(age) : null,
          marks: marks.trim(),
          microchip: microchip.replace(/\s/g, ''),
          neutered,
          allergies: allergies.trim(),
          secretSign: secretSign.trim(),
        },
        photo,
        savedPhoto,
      );
      router.back();
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!pet) return;
    setError(null);
    setBusy('eliminar');
    try {
      await deletePet(uid, pet);
      router.dismissTo('/mis-mascotas');
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
      setBusy(null);
    }
  };

  return (
    <AccountScreen
      title={pet ? 'Editar ficha' : 'Registrar mascota'}
      back={{ onPress: () => router.back() }}
      footer={
        pet && confirmingDelete ? (
          <>
            {error ? <FieldError>{error}</FieldError> : null}
            {/* Reemplaza los otros botones para que quepa sin bajar la pantalla. */}
            <View style={styles.confirm}>
              <Text accessibilityLiveRegion="polite" style={styles.confirmText}>
                ¿Eliminar la ficha de {pet.name}? No se puede deshacer.
              </Text>
              <View style={styles.confirmButtons}>
                <View style={styles.confirmButton}>
                  <Button
                    label="Conservar"
                    variant="suave"
                    onPress={() => setConfirmingDelete(false)}
                    disabled={busy !== null}
                  />
                </View>
                <View style={styles.confirmButton}>
                  <Button
                    label="Sí, eliminar"
                    variant="peligro"
                    onPress={remove}
                    loading={busy === 'eliminar'}
                  />
                </View>
              </View>
            </View>
          </>
        ) : (
          <>
            {submitted && (invalid || speciesError) ? (
              <FieldError>Revisa los campos marcados en rojo</FieldError>
            ) : null}
            {error ? <FieldError>{error}</FieldError> : null}
            <Button
              label={pet ? 'Guardar cambios' : 'Guardar ficha'}
              onPress={submit}
              loading={busy === 'guardar'}
            />
            {pet ? (
              <Button
                label="Eliminar ficha"
                variant="peligro"
                icon={<Icon name="borrar" color={colors.error} />}
                onPress={() => setConfirmingDelete(true)}
                disabled={busy !== null}
              />
            ) : null}
          </>
        )
      }>
      <View style={styles.photoRow}>
        <Photo
          path={photo.path}
          uri={photo.uri}
          label="Foto de tu mascota"
          icon="huella"
          iconSize={64}
          style={styles.photo}
        />
        <Button
          label={hasPhoto ? 'Cambiar foto' : 'Agregar foto'}
          variant="suave"
          icon={<Icon name="camara" />}
          onPress={() => setPhotoOpen(true)}
        />
      </View>

      <TextField
        label="Nombre"
        value={name}
        onChangeText={setName}
        maxLength={40}
        autoCapitalize="words"
        error={submitted ? nameError : null}
      />
      <Chips
        label="Especie"
        options={speciesOptions}
        value={species}
        onChange={setSpecies}
        error={submitted ? speciesError : null}
      />
      <TextField
        label={species === 'otra' ? '¿Qué animal es?' : 'Raza'}
        value={breed}
        onChangeText={setBreed}
        maxLength={60}
        autoCapitalize="sentences"
        placeholder={species === 'otra' ? 'Conejo, loro…' : 'Si la sabes'}
      />
      <TextField
        label="Color"
        value={color}
        onChangeText={setColor}
        maxLength={60}
        autoCapitalize="sentences"
        placeholder="Dorado, blanco con manchas…"
      />
      <Chips label="Sexo" options={sexOptions} value={sex} onChange={setSex} />
      <TextField
        label="Edad en años (aproximada)"
        value={age}
        onChangeText={setAge}
        maxLength={3}
        keyboardType="number-pad"
        error={submitted ? ageError : null}
        hint="Escribe 0 si tiene menos de un año."
      />
      <TextField
        label="Señas"
        value={marks}
        onChangeText={setMarks}
        maxLength={300}
        multiline
        autoCapitalize="sentences"
        placeholder="Punta de la cola blanca, collar rojo…"
      />
      <TextField
        label="Seña secreta"
        value={secretSign}
        onChangeText={setSecretSign}
        maxLength={300}
        multiline
        autoCapitalize="sentences"
        hint="Solo tú la ves. Algo que no se note en la foto y sirva para probar que es tu mascota."
      />
      <TextField
        label="Microchip"
        value={microchip}
        onChangeText={setMicrochip}
        maxLength={24}
        keyboardType="number-pad"
        placeholder="Si tiene"
        error={submitted ? microchipError : null}
      />
      <Chips
        label="¿Está esterilizada tu mascota?"
        options={yesNoOptions}
        value={neutered}
        onChange={setNeutered}
      />
      <TextField
        label="Alergias"
        value={allergies}
        onChangeText={setAllergies}
        maxLength={200}
        autoCapitalize="sentences"
        placeholder="Si tiene"
      />

      <PhotoSheet
        visible={photoOpen}
        reason="Una foto clara es lo que más ayuda a reconocer a una mascota."
        onClose={() => setPhotoOpen(false)}
        onPick={(uri) => setPhoto({ path: null, uri })}
        onRemove={hasPhoto ? () => setPhoto({ path: null, uri: null }) : undefined}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  photoRow: { gap: spacing.sm },
  photo: { height: 212, borderRadius: radius.bloque },
  confirm: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.errorClaro,
  },
  confirmButtons: { flexDirection: 'row', gap: spacing.sm },
  confirmButton: { flex: 1 },
  confirmText: {
    fontFamily: fonts.textoFuerte,
    fontSize: 16,
    lineHeight: 22,
    color: colors.errorOscuro,
  },
});
