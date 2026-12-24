import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { FieldError } from '@/components/field-error';
import { LastSeenSheet } from '@/components/last-seen-sheet';
import { LoadState } from '@/components/load-state';
import { PhotoSheet } from '@/components/photo-sheet';
import { PhotoTile } from '@/components/photo-tile';
import { PlaceRow } from '@/components/place-row';
import { SecretSignField } from '@/components/secret-sign-field';
import { TextField } from '@/components/text-field';
import { Tip } from '@/components/tip';
import { colors } from '@/constants/theme';
import { sexOptions, speciesOptions } from '@/lib/pet-text';
import {
  hasPhoto,
  isFoundStarted,
  startFoundDraft,
  updateFoundDraft,
  useFoundDraft,
} from '@/lib/post-draft';
import { useSession } from '@/lib/session';
import { describeDay, describeHour } from '@/lib/time-text';
import { getFoundTextError } from '@/lib/validation';

/** PUB-08: "Está conmigo", una mascota encontrada sin reporte. */
export default function EncontradaScreen() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const { loaded, draft } = useFoundDraft();
  const [open, setOpen] = useState<'foto' | 'lugar' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Al publicar se borra el borrador: uno nuevo solo hace falta con la pantalla a la vista.
  const empty = useIsFocused() && loaded && !draft;
  useEffect(() => {
    if (empty) startFoundDraft(uid);
  }, [empty, uid]);

  const back = {
    onPress: () => (router.canGoBack() ? router.back() : router.replace('/publicar')),
  };
  if (!draft) {
    return (
      <AccountScreen title="Está conmigo" back={back}>
        <LoadState failed={false} />
      </AccountScreen>
    );
  }

  const secretSign = draft.secretSign ?? '';
  const missing = [
    !hasPhoto(draft) && 'la foto',
    !draft.species && 'la especie',
    !draft.location && 'el lugar',
    !secretSign.trim() && 'la seña secreta',
  ].filter(Boolean);
  const textErrors = [draft.breed, draft.color, draft.place, draft.description].map(
    getFoundTextError,
  );

  const submit = () => {
    setSubmitted(true);
    if (missing.length === 0 && !textErrors.some(Boolean)) router.push('/publicar/parecidas');
  };

  const foundAt = new Date(draft.lostAt);
  return (
    <AccountScreen
      title="Está conmigo"
      back={back}
      footer={
        <>
          {submitted && missing.length > 0 ? (
            <FieldError>{`Para seguir falta ${missing.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`}</FieldError>
          ) : null}
          <Button label="Buscar parecidas" onPress={submit} />
          {isFoundStarted(draft) ? (
            <Button
              label="Empezar de nuevo"
              variant="texto"
              onPress={() => {
                setSubmitted(false);
                startFoundDraft(uid);
              }}
            />
          ) : null}
        </>
      }>
      <PhotoTile
        photo={draft.photo}
        label="Foto de la mascota que encontraste"
        reason="Que se vean la cara y el collar. Deja por fuera la seña secreta, para comprobar quién es su familia."
        onPress={() => setOpen('foto')}
      />
      <Chips
        label="Especie"
        options={speciesOptions}
        value={draft.species}
        onChange={(species) => updateFoundDraft({ species })}
        error={submitted && !draft.species ? 'Elige una especie' : null}
      />
      {draft.species === 'otra' ? (
        <TextField
          label="¿Qué animal es?"
          value={draft.breed}
          onChangeText={(breed) => updateFoundDraft({ breed })}
          maxLength={60}
          autoCapitalize="sentences"
          placeholder="Conejo, loro…"
          error={getFoundTextError(draft.breed)}
        />
      ) : null}
      <TextField
        label="Color"
        value={draft.color}
        onChangeText={(color) => updateFoundDraft({ color })}
        maxLength={60}
        autoCapitalize="sentences"
        placeholder="Café con blanco"
        hint="Con el color ponemos primero las más parecidas."
        error={getFoundTextError(draft.color)}
      />
      <Chips
        label="Sexo (opcional)"
        options={sexOptions}
        value={draft.sex}
        onChange={(sex) => updateFoundDraft({ sex })}
      />
      <PlaceRow
        title="Donde la encontré"
        details={
          draft.location
            ? [
                draft.place.trim() || 'Punto marcado en el mapa',
                `${describeDay(foundAt)}, ${describeHour(foundAt)}`,
              ]
            : ['Márcalo en el mapa']
        }
        marked={draft.location !== null}
        label={draft.location ? 'Cambiar dónde la encontré' : 'Marcar dónde la encontré'}
        onPress={() => setOpen('lugar')}
      />
      <TextField
        label="¿Cómo está?"
        value={draft.description}
        onChangeText={(description) => updateFoundDraft({ description })}
        maxLength={500}
        multiline
        autoCapitalize="sentences"
        placeholder="Tranquila, con collar. Tiene agua y comida."
        hint="La ven todos. No cuentes aquí la seña secreta."
        error={getFoundTextError(draft.description)}
      />
      <SecretSignField
        value={secretSign}
        onChange={(text) => updateFoundDraft({ secretSign: text })}
        error={submitted && !secretSign.trim() ? 'Escribe la seña secreta' : null}
      />
      <Tip icon="buscar" color={colors.turquesaClaro}>
        Antes de publicarla, revisamos si se parece a alguna mascota perdida cerca.
      </Tip>

      <PhotoSheet
        visible={open === 'foto'}
        reason="Ayuda a que su familia la reconozca."
        onClose={() => setOpen(null)}
        onPick={(uri) => updateFoundDraft({ photo: { path: null, uri }, uploadedPhoto: null })}
      />
      <Modal visible={open === 'lugar'} animationType="slide" onRequestClose={() => setOpen(null)}>
        <LastSeenSheet
          found
          value={draft}
          onClose={() => setOpen(null)}
          onSave={({ location, place, placeEdited, lostAt }) => {
            updateFoundDraft({ location, place, placeEdited, lostAt });
            setOpen(null);
          }}
        />
      </Modal>
    </AccountScreen>
  );
}
