import type { NewNotice, Notice } from '@/lib/notices';
import type { SharedPhone } from '@/lib/phone-share';
import type { Post } from '@/lib/posts';

let notices: Notice[] = [];
let failed = false;
const listeners = new Set<() => void>();

/** Reemplaza los avisos en las pruebas de pantallas, con datos en memoria. */
export const fakeNotices = {
  get: () => notices,
  set(next: Notice[]) {
    notices = next;
    failed = false;
    listeners.forEach((listener) => listener());
  },
  fail() {
    failed = true;
    listeners.forEach((listener) => listener());
  },
  change: (id: string, changes: Partial<Notice>) =>
    fakeNotices.set(notices.map((item) => (item.id === id ? { ...item, ...changes } : item))),
  reset() {
    listeners.clear();
    notices = [];
    failed = false;
    fakeNoticesModule.isNoticeLimitReached.mockImplementation(async () => false);
  },
};

/** Luis tiene a Milo, la mascota de Ana, y no dejó su teléfono. */
export const luisNotice: Notice = {
  id: 'reporte-milo_luis',
  postId: 'reporte-milo',
  petName: 'Milo',
  ownerId: 'ana',
  finderId: 'luis',
  finderName: 'Luis',
  photoPath: null,
  location: { latitude: 7.12, longitude: -73.11 },
  place: 'Calle 48',
  note: 'Está bien',
  createdAt: new Date(Date.now() - 8 * 60_000),
  finderContact: null,
  finderSeenAt: null,
  ownerName: '',
  ownerContact: null,
  openedAt: null,
  thankedAt: null,
  question: null,
  livePhoto: null,
  ownerSeenAt: null,
};

export const makeContact = (phone: string) => ({ phone, shareId: 'uno', sharedAt: new Date() });

class FakeNoticeLimitError extends Error {}

export const fakeNoticesModule = {
  MAX_NOTICES: 5,
  NoticeLimitError: FakeNoticeLimitError,
  getNoticeId: (postId: string, finderId: string) => `${postId}_${finderId}`,
  isNoticeLimitReached: jest.fn(async () => false),
  watchNotices: (
    role: 'ownerId' | 'finderId',
    uid: string,
    onChange: (state: { data?: Notice[]; failed: boolean }) => void,
  ) => {
    const send = () =>
      onChange(
        failed
          ? { failed }
          : { data: notices.filter((notice) => notice[role] === uid), failed: false },
      );
    send();
    listeners.add(send);
    return () => {
      listeners.delete(send);
    };
  },
  sendNotice: jest.fn(
    async (finderId: string, post: Post, { photo, contact, ...content }: NewNotice) => {
      fakeNotices.set([
        ...notices,
        {
          ...luisNotice,
          ...content,
          id: `${post.id}_${finderId}`,
          postId: post.id,
          petName: post.name,
          ownerId: post.ownerId,
          finderId,
          photoPath: photo.uri,
          createdAt: new Date(),
          finderContact: contact && makeContact(contact.phone),
        },
      ]);
    },
  ),
  sharePhone: jest.fn(
    async (notice: Notice, side: 'finder' | 'owner', { phone }: SharedPhone, name: string) => {
      const contact = makeContact(phone);
      fakeNotices.change(
        notice.id,
        side === 'finder' ? { finderContact: contact } : { ownerContact: contact, ownerName: name },
      );
    },
  ),
  withdrawPhone: jest.fn(async (notice: Notice, side: 'finder' | 'owner') => {
    fakeNotices.change(
      notice.id,
      side === 'finder' ? { finderContact: null } : { ownerContact: null, ownerName: '' },
    );
  }),
  deleteNotice: jest.fn(async (notice: Notice) => {
    fakeNotices.set(notices.filter(({ id }) => id !== notice.id));
  }),
  markNotice: jest.fn(
    async (notice: Notice, field: 'openedAt' | 'finderSeenAt' | 'ownerSeenAt') => {
      fakeNotices.change(notice.id, { [field]: new Date() });
    },
  ),
  thankFinders: jest.fn(async (thanked: Notice[]) => {
    thanked.forEach(({ id }) => fakeNotices.change(id, { thankedAt: new Date() }));
  }),
};
