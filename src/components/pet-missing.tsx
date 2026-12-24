import { useRouter } from 'expo-router';

import { AccountScreen } from '@/components/account-screen';
import { LoadState } from '@/components/load-state';
import { Tip } from '@/components/tip';

/** Lo que se ve si la ficha todavía no carga o ya no existe. */
export function PetMissing({ loaded, failed }: { loaded: boolean; failed: boolean }) {
  const router = useRouter();
  return (
    <AccountScreen title="Ficha" back={{ onPress: () => router.dismissTo('/mis-mascotas') }}>
      {loaded ? <Tip icon="huella">Esta ficha ya no existe.</Tip> : <LoadState failed={failed} />}
    </AccountScreen>
  );
}
