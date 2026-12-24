import { useSyncExternalStore } from 'react';

import type { Answer, Claim, NewClaim } from '@/lib/claims';
import type { Contact, SharedPhone } from '@/lib/phone-share';
import type { Post } from '@/lib/posts';

import { makeContact } from './fake-notices';

let claims: Claim[] = [];
/** Teléfono de quien reclama, por reclamo. */
let contacts: Record<string, Contact> = {};
let failed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Reemplaza los reclamos en las pruebas de pantallas, con datos en memoria. */
export const fakeClaims = {
  get: () => claims,
  set(next: Claim[]) {
    claims = next;
    failed = false;
    notify();
  },
  setPhone(id: string, phone: string | null) {
    const { [id]: _, ...others } = contacts;
    contacts = phone ? { ...others, [id]: makeContact(phone) } : others;
    notify();
  },
  change: (id: string, changes: Partial<Claim>) =>
    fakeClaims.set(claims.map((item) => (item.id === id ? { ...item, ...changes } : item))),
  reset() {
    listeners.clear();
    claims = [];
    contacts = {};
    failed = false;
    fakeClaimsModule.isClaimLimitReached.mockImplementation(async () => false);
  },
};

/** Laura dice que la perra que Ana encontró es suya. */
export const lauraClaim: Claim = {
  id: 'encontrada-ana_laura',
  postId: 'encontrada-ana',
  keeperId: 'ana',
  claimantId: 'laura',
  claimantName: 'Laura',
  sign: 'Tiene una oreja doblada',
  photoPath: null,
  createdAt: new Date(Date.now() - 8 * 60_000),
  openedAt: null,
  answer: null,
  answeredAt: null,
  claimantSeenAt: null,
  keeperName: '',
  keeperContact: null,
};

class FakeClaimLimitError extends Error {}

export const fakeClaimsModule = {
  MAX_CLAIMS: 5,
  ClaimLimitError: FakeClaimLimitError,
  getClaimId: (postId: string, claimantId: string) => `${postId}_${claimantId}`,
  isClaimLimitReached: jest.fn(async () => false),
  watchClaims: (
    role: 'keeperId' | 'claimantId',
    uid: string,
    onChange: (state: { data?: Claim[]; failed: boolean }) => void,
  ) => {
    const send = () =>
      onChange(
        failed
          ? { failed }
          : { data: claims.filter((claim) => claim[role] === uid), failed: false },
      );
    send();
    return subscribe(send);
  },
  useClaimantContact: (id: string, enabled: boolean) => {
    const contact = useSyncExternalStore(subscribe, () => contacts[id] ?? null);
    return enabled ? contact : null;
  },
  sendClaim: jest.fn(
    async (claimantId: string, post: Post, { photo, contact, ...content }: NewClaim) => {
      const id = `${post.id}_${claimantId}`;
      fakeClaims.set([
        ...claims,
        {
          ...lauraClaim,
          ...content,
          id,
          postId: post.id,
          keeperId: post.ownerId,
          claimantId,
          photoPath: photo.uri,
          createdAt: new Date(),
        },
      ]);
      if (contact) fakeClaims.setPhone(id, contact.phone);
    },
  ),
  answerClaim: jest.fn(async ({ id }: Claim, answer: Answer) => {
    fakeClaims.change(id, {
      answer,
      answeredAt: new Date(),
      keeperName: '',
      keeperContact: null,
    });
  }),
  shareKeeperPhone: jest.fn(async ({ id }: Claim, { phone }: SharedPhone, keeperName: string) => {
    fakeClaims.change(id, { keeperName, keeperContact: makeContact(phone) });
  }),
  withdrawKeeperPhone: jest.fn(async ({ id }: Claim) => {
    fakeClaims.change(id, { keeperName: '', keeperContact: null });
  }),
  shareClaimantPhone: jest.fn(async ({ id }: Claim, { phone }: SharedPhone) => {
    fakeClaims.setPhone(id, phone);
  }),
  withdrawClaimantPhone: jest.fn(async ({ id }: Claim) => fakeClaims.setPhone(id, null)),
  withdrawClaimantPhoneIfAny: jest.fn(async ({ id }: Claim) => fakeClaims.setPhone(id, null)),
  deleteClaim: jest.fn(async ({ id }: Claim) => {
    fakeClaims.set(claims.filter((claim) => claim.id !== id));
  }),
  markClaim: jest.fn(async ({ id }: Claim, field: 'openedAt' | 'claimantSeenAt') => {
    fakeClaims.change(id, { [field]: new Date() });
  }),
};
