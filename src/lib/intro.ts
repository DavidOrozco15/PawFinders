import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'bienvenida:vista';

/** Las diapositivas se muestran una vez en cada teléfono. `seen` es `null` mientras se averigua. */
export function useIntro() {
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => active && setSeen(saved !== null))
      // Sin poder leerlo, se abre la bienvenida de siempre.
      .catch(() => active && setSeen(true));
    return () => {
      active = false;
    };
  }, []);

  const finish = () => {
    setSeen(true);
    AsyncStorage.setItem(STORAGE_KEY, 'si').catch(() => {
      // Solo se verán otra vez la próxima vez.
    });
  };
  return { seen, finish };
}
