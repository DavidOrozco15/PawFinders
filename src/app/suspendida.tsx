import { useRouter } from 'expo-router';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Tip } from '@/components/tip';
import { colors } from '@/constants/theme';
import { suspensionReasons } from '@/lib/moderation';
import { useSession } from '@/lib/session';
import { describeDate } from '@/lib/time-text';

/** SEG-09: qué pasó con la cuenta y cómo pedir que la revisen. */
export default function SuspendidaScreen() {
  const router = useRouter();
  const { suspension, signOut } = useSession();
  if (!suspension) return null;
  const { reason, message, until } = suspension;
  return (
    <AccountScreen
      footer={
        <>
          <Button
            label="Pedir que la revisen"
            onPress={() => router.push({ pathname: '/escribenos', params: { tipo: 'apelacion' } })}
          />
          <Button
            label="Borrar mi cuenta"
            variant="suave"
            onPress={() => router.push('/borrar-cuenta')}
          />
          <Button label="Cerrar sesión" variant="texto" onPress={signOut} />
        </>
      }>
      <Hero icon="prohibido" title="Tu cuenta está suspendida" color={colors.amarilloClaro}>
        {suspensionReasons[reason]}{' '}
        {until
          ? `Podrás volver a usarla el ${describeDate(until)}.`
          : 'La suspensión no tiene fecha de fin.'}
      </Hero>
      {message ? <Tip icon="mensaje">{message}</Tip> : null}
      <Tip icon="escudo" color={colors.turquesaClaro}>
        Si crees que es un error, cuéntanos qué pasó. Leemos cada mensaje y te respondemos ahí
        mismo.
      </Tip>
    </AccountScreen>
  );
}
