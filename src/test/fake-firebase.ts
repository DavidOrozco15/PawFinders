import type { ConsentState } from '@/lib/consents';
import type { Suspension } from '@/lib/moderation';
import type { Watched } from '@/lib/use-watched';

type FakeUser = {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string | null;
  providerData: { providerId: string }[];
  reload: () => Promise<void>;
  getIdToken: () => Promise<string>;
  getIdTokenResult: () => Promise<{ claims: object }>;
};

type Listener<T> = (value: T) => void;

/** Reemplaza a Firebase en las pruebas de pantallas: una cuenta y sus permisos en memoria. */
export const fake = {
  user: null as FakeUser | null,
  consents: { accepted: [], confirmed: true, unreachable: false } as ConsentState,
  /** La persona abrió el enlace del correo, pero la app aún no lo sabe. */
  linkOpened: false,
  userListener: null as Listener<FakeUser | null> | null,
  consentListener: null as Listener<ConsentState> | null,
  suspensionListener: null as Listener<Suspension | null> | null,

  setUser(
    email: string | null,
    emailVerified = false,
    { provider = 'password', name = null as string | null } = {},
  ) {
    fake.user = email
      ? {
          uid: 'ana',
          email,
          emailVerified,
          displayName: name,
          providerData: [{ providerId: provider }],
          reload: async () => {
            if (fake.user) fake.user.emailVerified ||= fake.linkOpened;
          },
          getIdTokenResult: async () => ({ claims: {} }),
          getIdToken: async () => {
            fake.userListener?.(fake.user);
            return 'token';
          },
        }
      : null;
    fake.userListener?.(fake.user);
  },

  setConsents(accepted: string[], changes: Partial<ConsentState> = {}) {
    fake.consents = { accepted, confirmed: true, unreachable: false, ...changes };
    fake.consentListener?.(fake.consents);
  },

  setSuspension(suspension: Suspension | null) {
    fake.suspensionListener?.(suspension);
  },

  reset() {
    Object.assign(fake, {
      user: null,
      consents: { accepted: [], confirmed: true, unreachable: false },
      linkOpened: false,
      userListener: null,
      consentListener: null,
      suspensionListener: null,
    });
  },
};

/** Versiones vigentes de `src/lib/consents.ts`. */
const versions: Record<string, number> = { datos: 3, normas: 1 };

export const allConsents = Object.entries(versions).map(([type, version]) => `${type}-v${version}`);

export const fakeAuthModule = {
  onIdTokenChanged: (_: unknown, listener: Listener<FakeUser | null>) => {
    fake.userListener = listener;
    listener(fake.user);
    return () => {};
  },
  createUserWithEmailAndPassword: jest.fn(async (_: unknown, email: string) => {
    fake.setUser(email);
    return { user: fake.user };
  }),
  signInWithEmailAndPassword: jest.fn(async (_: unknown, email: string) => {
    fake.setUser(email, true);
  }),
  EmailAuthProvider: { credential: (email: string, password: string) => ({ email, password }) },
  GoogleAuthProvider: {
    PROVIDER_ID: 'google.com',
    credential: (token: string) => ({ token }),
  },
  signInWithCredential: jest.fn(async (_: unknown, { token }: { token: string }) => {
    const { email, name } = JSON.parse(token);
    fake.setUser(email, true, { provider: 'google.com', name });
  }),
  reauthenticateWithCredential: jest.fn(async () => {}),
  signOut: jest.fn(async () => fake.setUser(null)),
  sendEmailVerification: jest.fn(async () => {}),
  sendPasswordResetEmail: jest.fn(async () => {}),
};

export const fakeConsentsModule = {
  watchConsents: (_: string, listener: Listener<ConsentState>) => {
    fake.consentListener = listener;
    listener(fake.consents);
    return () => {};
  },
  watchConsentDates: (_: string, onChange: Listener<Watched<{ datos: Date }>>) => {
    onChange({ data: { datos: new Date(2026, 1, 3) }, failed: false });
    return () => {};
  },
  acceptConsents: jest.fn(async (_: string, types: string[]) => {
    fake.setConsents([
      ...fake.consents.accepted,
      ...types.map((type) => `${type}-v${versions[type]}`),
    ]);
  }),
};

export const fakeModerationModule = {
  watchSuspension: (_: string, listener: Listener<Suspension | null>) => {
    fake.suspensionListener = listener;
    listener(null);
    return () => {};
  },
};

export const fakeFirebaseModule = {
  auth: {
    authStateReady: async () => {},
    get currentUser() {
      return fake.user;
    },
  },
  db: {},
};
