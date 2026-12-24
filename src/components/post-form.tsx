import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { ConfirmDelete } from '@/components/confirm-delete';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { PhotoSheet } from '@/components/photo-sheet';
import { LastSeenSheet } from '@/components/last-seen-sheet';
import type { LastSeen } from '@/components/place-fields';
import { PlaceRow } from '@/components/place-row';
import { SecretSignField } from '@/components/secret-sign-field';
import { TextField } from '@/components/text-field';
import { colors, spacing } from '@/constants/theme';
import { discardPending } from '@/lib/outbox';
import { behaviorOptions, sexOptions, speciesOptions } from '@/lib/pet-text';
import type { Sex, Species } from '@/lib/pets';
import type { PhotoDraft } from '@/lib/photos';
import { deletePost, updatePost, useSecretSign, type Behavior, type Post } from '@/lib/posts';
import { getSaveErrorMessage } from '@/lib/saving';
import { describeDay, describeHour } from '@/lib/time-text';
import { getFoundTextError, getPublicTextError } from '@/lib/validation';

export function PostForm({ post }: { post: Post }) {
  const router = useRouter();
  const [photo, setPhoto] = useState<PhotoDraft>({ path: post.photoPath, uri: null });
  const [name, setName] = useState(post.name);
  const [species, setSpecies] = useState<Species | null>(post.species);
  const [breed, setBreed] = useState(post.breed);
  const [color, setColor] = useState(post.color);
  const [sex, setSex] = useState<Sex | null>(post.sex);
  const [description, setDescription] = useState(post.description);
  const [behavior, setBehavior] = useState<Behavior | null>(post.behavior);
  const [lastSeen, setLastSeen] = useState<LastSeen>({
    location: post.location,
    place: post.place,
    placeEdited: false,
    lostAt: post.lostAt.getTime(),
  });

  const [open, setOpen] = useState<'foto' | 'lugar' | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState<'guardar' | 'eliminar' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const found = post.status === 'encontrada';
  const getTextError = found ? getFoundTextError : getPublicTextError;
  const { data: savedSign } = useSecretSign(post.id);
  const [editedSign, setEditedSign] = useState<string | null>(null);
  const sign = editedSign ?? savedSign;
  const signMissing = found && sign !== undefined && !sign.trim();
  const invalid = !species || signMissing || [name, breed, color, description].some(getTextError);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    const { location, place, lostAt } = lastSeen;
    if (invalid || !location) return;
    if (found && sign === undefined) {
      setError('No pudimos traer la seña secreta. Revisa tu conexión y vuelve a intentar.');
      return;
    }
    setBusy('guardar');
    try {
      await updatePost(
        post,
        {
          name: name.trim(),
          species,
          breed: breed.trim(),
          color: color.trim(),
          sex,
          location,
          place: place.trim(),
          lostAt: new Date(lostAt),
          description: description.trim(),
          behavior,
        },
        photo,
        found ? (sign ?? '').trim() : null,
      );
      router.back();
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
      setBusy(null);
    }
  };

  const remove = async () => {
    setError(null);
    setBusy('eliminar');
    try {
      await deletePost(post);
      // Si el envío quedó sin respuesta, seguiría pendiente y lo publicaría otra vez.
      await discardPending(post.ownerId, post.id);
      router.dismissTo('/mis-publicaciones');
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
      setBusy(null);
    }
  };

  return (
    <AccountScreen
      title="Editar reporte"
      back={{ onPress: () => router.back() }}
      footer={
        <>
          {submitted && invalid ? (
            <FieldError>Revisa los campos marcados en rojo</FieldError>
          ) : null}
          {error ? <FieldError>{error}</FieldError> : null}
          {confirmingDelete ? (
            <ConfirmDelete
              question={`¿Eliminar el reporte${post.name ? ` de ${post.name}` : ''}? No se puede deshacer.`}
              onKeep={() => setConfirmingDelete(false)}
              onDelete={remove}
              deleting={busy === 'eliminar'}
            />
          ) : (
            <>
              <Button label="Guardar cambios" onPress={submit} loading={busy === 'guardar'} />
              <Button
                label="Eliminar reporte"
                variant="peligro"
                icon={<Icon name="borrar" color={colors.error} />}
                onPress={() => setConfirmingDelete(true)}
                disabled={busy !== null}
              />
            </>
          )}
        </>
      }>
      <View style={styles.photoRow}>
        <Photo
          path={photo.path}
          uri={photo.uri}
          label="Foto del reporte"
          icon="huella"
          style={styles.photo}
        />
        <View style={styles.photoButton}>
          <Button
            label="Cambiar foto"
            variant="suave"
            icon={<Icon name="camara" />}
            onPress={() => setOpen('foto')}
          />
        </View>
      </View>
      {found ? null : (
        <TextField
          label="Nombre (opcional)"
          value={name}
          onChangeText={setName}
          maxLength={40}
          autoCapitalize="words"
          error={getTextError(name)}
        />
      )}
      <Chips
        label="Especie"
        options={speciesOptions}
        value={species}
        onChange={setSpecies}
        error={species ? null : 'Elige una especie'}
      />
      <View style={styles.row}>
        <View style={styles.column}>
          <TextField
            label={species === 'otra' ? '¿Qué animal es?' : 'Raza'}
            value={breed}
            onChangeText={setBreed}
            maxLength={60}
            autoCapitalize="sentences"
            error={getTextError(breed)}
          />
        </View>
        <View style={styles.column}>
          <TextField
            label="Color"
            value={color}
            onChangeText={setColor}
            maxLength={60}
            autoCapitalize="sentences"
            error={getTextError(color)}
          />
        </View>
      </View>
      <Chips label="Sexo (opcional)" options={sexOptions} value={sex} onChange={setSex} />
      <PlaceRow
        title={found ? 'Donde la encontré' : 'Última ubicación'}
        details={[
          lastSeen.place.trim() || 'Punto marcado en el mapa',
          `${describeDay(new Date(lastSeen.lostAt))}, ${describeHour(new Date(lastSeen.lostAt))}`,
        ]}
        marked
        label={found ? 'Cambiar dónde la encontré' : 'Cambiar la última ubicación'}
        onPress={() => setOpen('lugar')}
      />
      <TextField
        label={found ? '¿Cómo está?' : 'Descripción'}
        value={description}
        onChangeText={setDescription}
        maxLength={500}
        multiline
        autoCapitalize="sentences"
        hint={
          found
            ? 'La ven todos. No cuentes aquí la seña secreta.'
            : 'Señas, collar y carácter. No escribas tu teléfono aquí.'
        }
        error={getTextError(description)}
      />
      {found ? (
        <SecretSignField
          value={sign ?? ''}
          onChange={setEditedSign}
          error={signMissing ? 'Escribe la seña secreta' : null}
        />
      ) : (
        <Chips
          label="Si alguien la ve"
          options={behaviorOptions}
          value={behavior}
          onChange={setBehavior}
        />
      )}

      <PhotoSheet
        visible={open === 'foto'}
        reason="Una foto clara es lo que más ayuda a reconocer a una mascota."
        onClose={() => setOpen(null)}
        onPick={(uri) => setPhoto({ path: null, uri })}
      />
      <Modal visible={open === 'lugar'} animationType="slide" onRequestClose={() => setOpen(null)}>
        <LastSeenSheet
          found={found}
          value={lastSeen}
          onClose={() => setOpen(null)}
          onSave={(next) => {
            setLastSeen(next);
            setOpen(null);
          }}
        />
      </Modal>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: { width: 104, height: 104, borderRadius: 24 },
  photoButton: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  column: { flex: 1 },
});
