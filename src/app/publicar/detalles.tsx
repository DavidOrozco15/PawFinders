import { Redirect, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { TextField } from '@/components/text-field';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { behaviorOptions, describePet } from '@/lib/pet-text';
import { getNextStep, updateDraft, usePostDraft } from '@/lib/post-draft';
import { usePublish } from '@/lib/use-publish';
import { getPublicTextError } from '@/lib/validation';

/** PUB-02 y PUB-03, paso 3: nota, carácter y publicar. Sin internet, queda por enviar (PUB-05). */
export default function DetallesScreen() {
  const router = useRouter();
  const { loaded, draft } = usePostDraft();
  const { publishing, error, publish } = usePublish();
  if (!draft) return loaded ? <Redirect href="/publicar/mascota" /> : null;
  const { species, location } = draft;
  if (!species || !location) return <Redirect href={getNextStep(draft)} />;

  const descriptionError = getPublicTextError(draft.description);
  // Una ficha se salta el paso 1, así que sus textos se revisan aquí.
  const petError = [draft.name, draft.breed, draft.color].some(getPublicTextError);

  const submit = () => {
    if (!descriptionError && !petError) publish(draft);
  };

  return (
    <AccountScreen
      title="Cuéntanos más"
      back={{ onPress: () => router.back() }}
      step={{ current: 3, total: 3 }}
      footer={
        <>
          {petError ? (
            <FieldError>
              Hay un teléfono en los datos de tu mascota. Toca el lápiz para quitarlo.
            </FieldError>
          ) : null}
          {error ? <FieldError>{`${error} Tu reporte sigue guardado aquí.`}</FieldError> : null}
          <Button
            label="Publicar ahora"
            variant="urgente"
            icon={<Icon name="alerta" />}
            onPress={submit}
            loading={publishing}
          />
        </>
      }>
      <TextField
        label="Descripción"
        value={draft.description}
        onChangeText={(description) => updateDraft({ description })}
        maxLength={500}
        multiline
        autoCapitalize="sentences"
        hint="Señas, collar y carácter. No escribas tu teléfono aquí."
        error={descriptionError}
      />
      <Chips
        label="Si alguien la ve"
        options={behaviorOptions}
        value={draft.behavior}
        onChange={(behavior) => updateDraft({ behavior })}
      />
      <View style={styles.privacy}>
        <Icon name="candado" />
        <Text style={styles.privacyText}>
          <Text style={styles.strong}>Tu teléfono no se publica.</Text> Otras personas con cuenta
          verán la foto, el lugar y lo que escribiste.
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Corregir los datos de tu mascota"
        disabled={publishing}
        onPress={() => router.push({ pathname: '/publicar/datos', params: { volver: '1' } })}
        style={styles.summary}>
        <Photo
          path={draft.photo.path}
          uri={draft.photo.uri}
          label="Foto de tu mascota"
          icon="huella"
          style={styles.photo}
        />
        <View style={styles.summaryText}>
          <Text style={styles.name}>{draft.name.trim() || 'Sin nombre'}</Text>
          <Text style={styles.detail}>
            {[describePet({ ...draft, species }), draft.place.trim()].filter(Boolean).join('. ')}
          </Text>
        </View>
        <Icon name="editar" color={colors.verdeProfundo} />
      </Pressable>
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  privacy: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: 24,
    backgroundColor: colors.turquesaClaro,
    flexDirection: 'row',
  },
  privacyText: {
    flex: 1,
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 21,
    color: colors.tinta,
  },
  strong: { fontFamily: fonts.textoFuerte },
  summary: {
    padding: spacing.sm,
    gap: 14,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  photo: { width: 84, height: 84, borderRadius: 20 },
  summaryText: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.titulo, fontSize: 19, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
});
