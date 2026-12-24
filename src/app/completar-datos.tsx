import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { LoadState } from '@/components/load-state';
import { Intro } from '@/components/note';
import { PersonalFields, readPersonal, toPersonalDraft } from '@/components/personal-fields';
import { saveProfile } from '@/lib/personal-data';
import { useProfile, type Profile } from '@/lib/profile';
import { getSaveErrorMessage } from '@/lib/saving';
import { useSession } from '@/lib/session';

/** CTA-02: pide los datos que le falten a una cuenta, sin importar cuándo ni cómo se creó. */
export default function CompletarDatosScreen() {
  const { signOut } = useSession();
  const { data: profile, failed } = useProfile();
  if (profile) return <DataForm profile={profile} />;
  return (
    <AccountScreen title="Completa tus datos" back={{ label: 'Cerrar sesión', onPress: signOut }}>
      <LoadState failed={failed} />
    </AccountScreen>
  );
}

function DataForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { user, signOut } = useSession();
  const [draft, setDraft] = useState(() =>
    toPersonalDraft({ ...profile, name: profile.name || (user?.name ?? '') }),
  );
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    const data = readPersonal(draft);
    if (!user || !data) return;
    setSaving(true);
    try {
      // Al guardarse, la sesión cambia de estado y la app abre sola.
      const { photoPath } = profile;
      await saveProfile(user.uid, data, { path: photoPath, uri: null }, photoPath);
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
    }
    setSaving(false);
  };

  return (
    <AccountScreen
      title="Completa tus datos"
      back={{ label: 'Cerrar sesión', onPress: signOut }}
      footer={
        <>
          {error ? <FieldError>{error}</FieldError> : null}
          <Button label="Guardar y seguir" onPress={submit} loading={saving} />
          <Button
            label="Borrar mi cuenta"
            variant="texto"
            disabled={saving}
            onPress={() => router.push('/borrar-cuenta')}
          />
        </>
      }>
      <Intro>Los necesitamos para que uses PawFinders. Solo te los pedimos una vez.</Intro>
      <PersonalFields value={draft} onChange={setDraft} showErrors={submitted} />
    </AccountScreen>
  );
}
