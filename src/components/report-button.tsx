import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { colors } from '@/constants/theme';
import type { ReportTarget } from '@/lib/reports';

/** CON-08: abre "Reportar". `name` es cómo se verá la persona en la lista de bloqueadas. */
export function useReport({ kind, id, personId }: ReportTarget, name: string) {
  const router = useRouter();
  return () =>
    router.push({
      pathname: '/reportar',
      params: { tipo: kind, id, persona: personId, nombre: name },
    });
}

type ReportButtonProps = { target: ReportTarget; name: string; label?: string };

export function ReportButton({ target, name, label = 'Reportar abuso' }: ReportButtonProps) {
  const report = useReport(target, name);
  return (
    <Button
      label={label}
      variant="peligro"
      icon={<Icon name="bandera" size={20} color={colors.error} />}
      onPress={report}
    />
  );
}
