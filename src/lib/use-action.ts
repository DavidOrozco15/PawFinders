import { useState } from 'react';

import { getSaveErrorMessage } from './saving';

/** Botón que guarda algo: muestra que está en curso, evita repetirlo y dice qué falló. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Devuelve `true` si salió bien. */
  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
      return true;
    } catch (cause) {
      setError(getSaveErrorMessage(cause));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}
