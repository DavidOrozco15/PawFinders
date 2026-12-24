import type { Block } from '@/lib/blocked-people';
import type { ReportReason, ReportTarget } from '@/lib/reports';
import type { Watched } from '@/lib/use-watched';

let blocks: Block[] = [];
const listeners = new Set<() => void>();

/** Reemplaza a las personas bloqueadas en las pruebas de pantallas, con datos en memoria. */
export const fakeBlocks = {
  set(next: Block[]) {
    blocks = next;
    listeners.forEach((listener) => listener());
  },
  reset() {
    listeners.clear();
    blocks = [];
  },
};

export const fakeBlocksModule = {
  watchBlocks: (_: string, onChange: (state: Watched<Block[]>) => void) => {
    const send = () => onChange({ data: blocks, failed: false });
    send();
    listeners.add(send);
    return () => {
      listeners.delete(send);
    };
  },
  unblock: jest.fn(async (_: string, uid: string) =>
    fakeBlocks.set(blocks.filter((block) => block.uid !== uid)),
  ),
};

export const fakeReportsModule = {
  sendReport: jest.fn(
    async (_: string, target: ReportTarget, __: ReportReason, label: string | null) => {
      if (label) {
        fakeBlocks.set([...blocks, { uid: target.personId, label, createdAt: new Date() }]);
      }
    },
  ),
};
