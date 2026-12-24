import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { ConfirmDelete } from '@/components/confirm-delete';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { PhotosField } from '@/components/photos-field';
import { TextField } from '@/components/text-field';
import { colors } from '@/constants/theme';
import { getAge, sexOptions, speciesOptions } from '@/lib/pet-text';
import { createPetId, deletePet, savePet, type Pet, type Sex, type Species } from '@/lib/pets';
import { getPhotoPaths, toPhotoDrafts } from '@/lib/photo-list';
import type { PhotoDraft } from '@/lib/photos';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';
import { getAgeError, getMicrochipError } from '@/lib/validation';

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

  const [photos, setPhotos] = useState<PhotoDraft[]>(pet ? toPhotoDrafts(pet) : []);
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

  const [submitted, setSubmitted] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState<'guardar' | 'eliminar' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nameError = name.trim() ? null : 'Escribe el nombre de tu mascota';
  const speciesError = species ? null : 'Elige una especie';
  const ageError = getAgeError(age);
  const microchipError = getMicrochipError(microchip);
  const invalid = Boolean(nameError || ageError || microchipError);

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
        photos,
        pet ? getPhotoPaths(pet) : [],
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
            <ConfirmDelete
              question={`¿Eliminar la ficha de ${pet.name}? No se puede deshacer.`}
              onKeep={() => setConfirmingDelete(false)}
              onDelete={remove}
              deleting={busy === 'eliminar'}
            />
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
      <PhotosField
        photos={photos}
        onChange={setPhotos}
        label="Foto de tu mascota"
        reason="Una foto clara es lo que más ayuda a reconocer a una mascota."
      />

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
    </AccountScreen>
  );
}
