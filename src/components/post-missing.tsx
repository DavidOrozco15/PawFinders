import { useRouter } from 'expo-router';

import { AccountScreen, Hero } from '@/components/account-screen';
import { LoadState } from '@/components/load-state';

/** Lo que se ve si el reporte todavía no carga o ya no existe. */
export function PostMissing({ loaded, failed }: { loaded: boolean; failed: boolean }) {
  const router = useRouter();
  return (
    <AccountScreen
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}>
      {loaded ? (
        <Hero icon="huella" title="Este reporte ya no está">
          Puede que su familia lo haya retirado.
        </Hero>
      ) : (
        <LoadState failed={failed} />
      )}
    </AccountScreen>
  );
}
