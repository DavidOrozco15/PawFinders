import { useRouter } from 'expo-router';

import { sendReport, type ReportReason, type ReportTarget } from './reports';
import { useSession } from './session';
import { useWithdrawFrom } from './shared-phones';
import { useAction } from './use-action';

export type ReportParams = {
  tipo: ReportTarget['kind'];
  id: string;
  persona: string;
  /** Cómo reconocerá a la persona en la lista de bloqueadas. */
  nombre: string;
};

/** CON-08: envía el reporte, bloquea si la persona quiere y pasa a la confirmación. */
export function useSendReport({ tipo, id, persona, nombre }: ReportParams) {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const withdrawFrom = useWithdrawFrom();
  const { busy, error, run } = useAction();
  const send = async (reason: ReportReason, block: boolean, detail = '') => {
    const sent = await run(async () => {
      // Primero se retira el teléfono: después de bloquear, su aviso ya no se ve.
      if (block) await withdrawFrom(persona);
      const label = block ? nombre || 'Una persona que reportaste' : null;
      await sendReport(uid, { kind: tipo, id, personId: persona }, reason, label, detail);
    });
    if (sent) {
      router.replace({ pathname: '/reporte-enviado', params: { bloqueada: block ? '1' : '' } });
    }
  };
  return { busy, error, send };
}
