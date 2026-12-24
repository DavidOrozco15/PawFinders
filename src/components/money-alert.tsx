import { useRouter } from 'expo-router';

import { Strong } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Tip } from '@/components/tip';
import { colors } from '@/constants/theme';
import type { ReportTarget } from '@/lib/reports';

/** Escudo contra estafas: el consejo de no pagar. */
export const NoMoneyTip = () => (
  <Tip icon="prohibido" color={colors.errorClaro}>
    <Strong>Nunca envíes dinero</Strong> para que te la devuelvan, ni por el transporte ni por el
    cuidado.
  </Tip>
);

/** Abre "Me pidió dinero". `name` es cómo se verá la persona en la lista de bloqueadas. */
export function MoneyButton({ target, name }: { target: ReportTarget; name: string }) {
  const router = useRouter();
  const { kind, id, personId } = target;
  return (
    <Button
      label="Me pidió dinero"
      variant="peligro"
      icon={<Icon name="alerta" size={20} color={colors.error} />}
      onPress={() =>
        router.push({
          pathname: '/me-pidio-dinero',
          params: { tipo: kind, id, persona: personId, nombre: name },
        })
      }
    />
  );
}
