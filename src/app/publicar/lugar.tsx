import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { isPlaceReady, PlaceFields } from '@/components/place-fields';
import { suggestPlace, updateDraft, usePostDraft } from '@/lib/post-draft';

/** PUB-02, paso 2: último lugar, día y hora. */
export default function LugarScreen() {
  const router = useRouter();
  const { loaded, draft } = usePostDraft();
  const [submitted, setSubmitted] = useState(false);
  if (!draft) return loaded ? <Redirect href="/publicar/mascota" /> : null;

  const submit = () => {
    setSubmitted(true);
    if (isPlaceReady(draft)) router.push('/publicar/detalles');
  };

  return (
    <AccountScreen
      title="¿Dónde se perdió?"
      back={{ onPress: () => router.back() }}
      step={{ current: 2, total: 3 }}
      footer={
        <>
          {submitted && !draft.location ? (
            <FieldError>Mueve el mapa hasta el último lugar donde la viste</FieldError>
          ) : null}
          <Button label="Usar este lugar" onPress={submit} />
        </>
      }>
      <PlaceFields value={draft} onChange={updateDraft} onSuggestPlace={suggestPlace} />
    </AccountScreen>
  );
}
