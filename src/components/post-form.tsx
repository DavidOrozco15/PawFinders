import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { ConfirmDelete } from '@/components/confirm-delete';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { PhotoSheet } from '@/components/photo-sheet';
import { isPlaceReady, PlaceFields, type LastSeen } from '@/components/place-fields';
import { TextField } from '@/components/text-field';
import { colors, fonts, spacing } from '@/constants/theme';
import { discardPending } from '@/lib/outbox';
import { behaviorOptions, sexOptions, speciesOptions } from '@/lib/pet-text';
import type { Sex, Species } from '@/lib/pets';
import type { PhotoDraft } from '@/lib/photos';
import { deletePost, updatePost, type Behavior, type Post } from '@/lib/posts';
import { getSaveErrorMessage } from '@/lib/saving';
import { describeDay, describeHour } from '@/lib/time-text';
import { getPublicTextError } from '@/lib/validation';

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

  const invalid = !species || [name, breed, color, description].some(getPublicTextError);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    const { location, place, lostAt } = lastSeen;
    if (invalid || !location) return;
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
      <TextField
        label="Nombre (opcional)"
        value={name}
        onChangeText={setName}
        maxLength={40}
        autoCapitalize="words"
        error={getPublicTextError(name)}
      />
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
            error={getPublicTextError(breed)}
          />
        </View>
        <View style={styles.column}>
          <TextField
            label="Color"
            value={color}
            onChangeText={setColor}
            maxLength={60}
            autoCapitalize="sentences"
            error={getPublicTextError(color)}
          />
        </View>
      </View>
      <Chips label="Sexo (opcional)" options={sexOptions} value={sex} onChange={setSex} />
      <View style={styles.place}>
        <View style={styles.placeIcon}>
          <Icon name="marcador" />
        </View>
        <View style={styles.placeText}>
          <Text style={styles.strong}>Última ubicación</Text>
          <Text style={styles.detail}>{lastSeen.place.trim() || 'Punto marcado en el mapa'}</Text>
          <Text style={styles.detail}>
            {describeDay(new Date(lastSeen.lostAt))}, {describeHour(new Date(lastSeen.lostAt))}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cambiar la última ubicación"
          onPress={() => setOpen('lugar')}
          style={styles.change}>
          <Text style={styles.changeText}>Cambiar</Text>
        </Pressable>
      </View>
      <TextField
        label="Descripción"
        value={description}
        onChangeText={setDescription}
        maxLength={500}
        multiline
        autoCapitalize="sentences"
        hint="Señas, collar y carácter. No escribas tu teléfono aquí."
        error={getPublicTextError(description)}
      />
      <Chips
        label="Si alguien la ve"
        options={behaviorOptions}
        value={behavior}
        onChange={setBehavior}
      />

      <PhotoSheet
        visible={open === 'foto'}
        reason="Una foto clara es lo que más ayuda a reconocer a una mascota."
        onClose={() => setOpen(null)}
        onPick={(uri) => setPhoto({ path: null, uri })}
      />
      <Modal visible={open === 'lugar'} animationType="slide" onRequestClose={() => setOpen(null)}>
        <PlaceSheet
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

type PlaceSheetProps = {
  value: LastSeen;
  onClose: () => void;
  onSave: (value: LastSeen) => void;
};

/** Trabaja sobre una copia: al volver sin guardar, el reporte conserva su lugar. */
function PlaceSheet({ value, onClose, onSave }: PlaceSheetProps) {
  const [draft, setDraft] = useState(value);
  return (
    <AccountScreen
      title="¿Dónde se perdió?"
      back={{ onPress: onClose }}
      footer={
        <Button label="Usar este lugar" onPress={() => isPlaceReady(draft) && onSave(draft)} />
      }>
      <PlaceFields
        value={draft}
        onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
        onSuggestPlace={(place) =>
          // Sin un nombre nuevo se queda el que escribió la persona.
          setDraft((current) => (current.placeEdited || !place ? current : { ...current, place }))
        }
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: { width: 104, height: 104, borderRadius: 24 },
  photoButton: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  column: { flex: 1 },
  place: {
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: spacing.xs,
    gap: spacing.sm,
    borderRadius: 24,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  placeIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeText: { flex: 1 },
  strong: { fontFamily: fonts.textoFuerte, fontSize: 15, lineHeight: 20, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
  change: { minHeight: 48, paddingHorizontal: spacing.sm, justifyContent: 'center' },
  changeText: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.verdeProfundo },
});
