import { useRouter } from 'expo-router';

import { AccountScreen, Hero } from '@/components/account-screen';
import { FieldError } from '@/components/field-error';
import { LoadState } from '@/components/load-state';
import { Row, RowGroup } from '@/components/row';
import { colors } from '@/constants/theme';
import { unblock } from '@/lib/blocked-people';
import { useBlocks } from '@/lib/blocks';
import { useSession } from '@/lib/session';
import { describeDate } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';

/** CON-08: a quién bloqueó la persona. */
export default function BloqueadasScreen() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const { data: blocks, failed } = useBlocks();
  const { busy, error, run } = useAction();
  return (
    <AccountScreen
      title="Personas bloqueadas"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/ajustes')) }}>
      {!blocks ? (
        <LoadState failed={failed} />
      ) : blocks.length === 0 ? (
        <Hero icon="prohibido" title="No has bloqueado a nadie" color={colors.turquesaClaro}>
          Puedes hacerlo al reportar una publicación, un aviso, una pista o un reclamo.
        </Hero>
      ) : (
        <RowGroup title="No ves nada de estas personas">
          {blocks.map((block) => (
            <Row
              key={block.uid}
              label={block.label}
              detail={`Desde el ${describeDate(block.createdAt)}`}
              action={{
                label: 'Desbloquear',
                accessibilityLabel: `Desbloquear: ${block.label}`,
                disabled: busy,
              }}
              onPress={() => run(() => unblock(uid, block.uid))}
            />
          ))}
        </RowGroup>
      )}
      {error ? <FieldError>{error}</FieldError> : null}
    </AccountScreen>
  );
}
