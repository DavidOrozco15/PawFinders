import type { Complaint, NewComplaint } from '@/lib/complaints';
import type { Watched } from '@/lib/use-watched';

let complaints: Complaint[] = [];
const listeners = new Set<() => void>();

/** Reemplaza los mensajes de "Escríbenos" en las pruebas de pantallas, con datos en memoria. */
export const fakeComplaints = {
  set(next: Complaint[]) {
    complaints = next;
    listeners.forEach((listener) => listener());
  },
  reset() {
    listeners.clear();
    complaints = [];
  },
};

let created = 0;

export const fakeComplaintsModule = {
  markReply: jest.fn(async (id: string) =>
    fakeComplaints.set(
      complaints.map((complaint) =>
        complaint.id === id ? { ...complaint, unread: false } : complaint,
      ),
    ),
  ),
  createComplaintId: () => `mensaje-${++created}`,
  watchComplaints: (_: string, onChange: (state: Watched<Complaint[]>) => void) => {
    const send = () => onChange({ data: complaints, failed: false });
    send();
    listeners.add(send);
    return () => {
      listeners.delete(send);
    };
  },
  sendComplaint: jest.fn(async (_: string, complaint: NewComplaint) =>
    fakeComplaints.set([
      { ...complaint, createdAt: new Date(), reply: '', unread: false, repliedAt: null },
      ...complaints,
    ]),
  ),
};
