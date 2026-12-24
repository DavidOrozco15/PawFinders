import { useState } from 'react';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { isPlaceReady, PlaceFields, type LastSeen } from '@/components/place-fields';

type LastSeenSheetProps = {
  /** La mascota está con alguien: se marca dónde apareció. */
  found: boolean;
  value: LastSeen;
  onClose: () => void;
  onSave: (value: LastSeen) => void;
};

/** Trabaja sobre una copia: al volver sin guardar, el reporte conserva su lugar. */
export function LastSeenSheet({ found, value, onClose, onSave }: LastSeenSheetProps) {
  const [draft, setDraft] = useState(value);
  const [submitted, setSubmitted] = useState(false);
  return (
    <AccountScreen
      title={found ? '¿Dónde la encontraste?' : '¿Dónde se perdió?'}
      back={{ onPress: onClose }}
      footer={
        <>
          {submitted && !draft.location ? (
            <FieldError>Mueve el mapa hasta donde apareció</FieldError>
          ) : null}
          <Button
            label="Usar este lugar"
            onPress={() => {
              setSubmitted(true);
              if (isPlaceReady(draft)) onSave(draft);
            }}
          />
        </>
      }>
      <PlaceFields
        found={found}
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
