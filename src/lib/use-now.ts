import { useEffect, useState } from 'react';

/** Hora actual, que avanza cada minuto para que "hace 5 minutos" no se quede quieto. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
