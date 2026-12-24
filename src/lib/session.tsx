import {
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { getErrorCode } from './auth-errors';
import {
  acceptConsents,
  getMissingConsents,
  watchConsents,
  type ConsentState,
  type ConsentType,
} from './consents';
import { auth } from './firebase';
import { signInWithGoogle, usesGoogle } from './google';
import { watchSuspension, type Suspension } from './moderation';
import {
  saveProfile,
  watchPersonalData,
  type PersonalData,
  type PersonalDataState,
} from './personal-data';
import { forgetDevice } from './push';
import { registerUse } from './session-expiry';

export type SessionUser = {
  uid: string;
  email: string;
  emailVerified: boolean;
  /** El nombre que dio Google. */
  name: string;
  /** Entra con Google: puede no tener contraseña. */
  google: boolean;
};

/** Decide qué pantallas puede abrir la persona. */
export type SessionStatus =
  | 'cargando'
  | 'sin-sesion'
  | 'sin-confirmar'
  | 'suspendida'
  | 'sin-permisos'
  | 'sin-datos'
  | 'sin-conexion'
  | 'lista';

export function getSessionStatus(
  user: SessionUser | null | undefined,
  consents: ConsentState | null,
  personalData: PersonalDataState | null,
  suspended = false,
): SessionStatus {
  if (user === undefined) return 'cargando';
  if (user === null) return 'sin-sesion';
  if (!user.emailVerified) return 'sin-confirmar';
  if (suspended) return 'suspendida';
  if (!consents) return 'cargando';
  // Los permisos van primero: sin ellos no se le piden más datos.
  if (getMissingConsents(consents.accepted).length > 0) {
    if (consents.confirmed) return 'sin-permisos';
    return consents.unreachable ? 'sin-conexion' : 'cargando';
  }
  if (!personalData) return 'cargando';
  if (personalData.complete) return 'lista';
  if (personalData.confirmed) return 'sin-datos';
  return personalData.unreachable ? 'sin-conexion' : 'cargando';
}

type Session = {
  status: SessionStatus;
  user: SessionUser | null;
  missingConsents: ConsentType[];
  /** SEG-09: por qué la cuenta está suspendida. */
  suspension: Suspension | null;
  /** El primer correo de confirmación no salió. */
  verificationFailed: boolean;
  signUp: (email: string, password: string, data: PersonalData) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  /** Crea la cuenta la primera vez. `token` es el permiso de la cuenta de Google elegida. */
  signInWithGoogle: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  /** Pregunta a Firebase si el correo ya se confirmó. */
  checkVerification: () => Promise<boolean>;
  acceptMissingConsents: () => Promise<void>;
  /** PER-04: cierra la sesión cuando `erase` termina de borrar la cuenta. */
  leaveAfter: (erase: () => Promise<void>) => Promise<void>;
  /** La cuenta se acaba de borrar. */
  accountDeleted: boolean;
};

export const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession necesita estar dentro de <SessionProvider>.');
  return session;
}

async function signOut() {
  await forgetDevice();
  await firebaseSignOut(auth);
}

async function signIn(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

/** SEG-09: si la suspensión terminó con la app cerrada, la sesión guardada todavía la lleva. */
async function renewSuspended() {
  try {
    const result = await auth.currentUser?.getIdTokenResult();
    if (result?.claims.suspended) await auth.currentUser?.getIdToken(true);
  } catch {
    // Sin internet, la app abre con lo que tiene guardado.
  }
}

async function resetPassword(email: string) {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (error) {
    // La pantalla responde igual para no revelar qué correos tienen cuenta.
    if (getErrorCode(error) !== 'auth/user-not-found') throw error;
  }
}

async function checkVerification() {
  const current = auth.currentUser;
  if (!current) return false;
  await current.reload();
  // El token nuevo lleva el correo confirmado a las reglas y avisa a `onIdTokenChanged`.
  if (current.emailVerified) await current.getIdToken(true);
  return current.emailVerified;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);
  const [consents, setConsents] = useState<{ uid: string; state: ConsentState } | null>(null);
  const [personalData, setPersonalData] = useState<{
    uid: string;
    state: PersonalDataState;
  } | null>(null);
  const [suspension, setSuspension] = useState<{ uid: string; state: Suspension } | null>(null);
  const [verificationFailed, setVerificationFailed] = useState(false);
  /** El servidor borra los permisos antes que la cuenta: sin esto, la app los volvería a pedir. */
  const [deleting, setDeleting] = useState(false);
  const [accountDeleted, setAccountDeleted] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    const endExpiredSession = async () => {
      if (await registerUse()) await signOut();
    };

    const start = async () => {
      await auth.authStateReady();
      await endExpiredSession();
      await renewSuspended();
      if (!active) return;
      unsubscribe = onIdTokenChanged(auth, (next) => {
        setUser(
          next && {
            uid: next.uid,
            email: next.email ?? '',
            emailVerified: next.emailVerified,
            name: next.displayName ?? '',
            google: usesGoogle(next),
          },
        );
      });
    };
    start();

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') endExpiredSession();
    });
    return () => {
      active = false;
      unsubscribe();
      appState.remove();
    };
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    return watchConsents(uid, (state) => setConsents({ uid, state }));
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return watchPersonalData(uid, (state) => setPersonalData({ uid, state }));
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    let known = false;
    return watchSuspension(uid, async (state) => {
      const changed = known !== Boolean(state);
      known = Boolean(state);
      if (state) setSuspension({ uid, state });
      // La sesión lleva la suspensión a las reglas. Al terminar, se renueva antes de abrir la app.
      if (changed) await auth.currentUser?.getIdToken(true).catch(() => {});
      if (!known) setSuspension(null);
    });
  }, [uid]);

  const signUp = async (email: string, password: string, data: PersonalData) => {
    setAccountDeleted(false);
    setVerificationFailed(false);
    const { user: created } = await createUserWithEmailAndPassword(auth, email.trim(), password);
    // La cuenta ya existe y la app pasa a "Confirma tu correo". Si los permisos o
    // los datos no se guardan, se vuelven a pedir después de confirmarlo.
    acceptConsents(created.uid, ['datos']).catch(() => {});
    saveProfile(created.uid, data).catch(() => {});
    sendEmailVerification(created).catch(() => setVerificationFailed(true));
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    setVerificationFailed(false);
  };

  const leaveAfter = async (erase: () => Promise<void>) => {
    setDeleting(true);
    try {
      await erase();
      setAccountDeleted(true);
      await signOut();
    } finally {
      setDeleting(false);
    }
  };

  const currentSuspension = suspension?.uid === uid ? (suspension?.state ?? null) : null;
  const consentState = consents?.uid === uid ? (consents?.state ?? null) : null;
  const personalDataState = personalData?.uid === uid ? (personalData?.state ?? null) : null;
  const missingConsents = getMissingConsents(consentState?.accepted ?? []);

  return (
    <SessionContext
      value={{
        status:
          deleting && user
            ? 'lista'
            : getSessionStatus(user, consentState, personalDataState, currentSuspension !== null),
        user: user ?? null,
        missingConsents,
        suspension: currentSuspension,
        verificationFailed,
        signUp,
        signIn: async (email, password) => {
          await signIn(email, password);
          setAccountDeleted(false);
        },
        signInWithGoogle: async (token) => {
          await signInWithGoogle(token);
          setAccountDeleted(false);
        },
        signOut,
        resetPassword,
        resendVerification,
        checkVerification,
        acceptMissingConsents: async () => {
          if (uid) await acceptConsents(uid, missingConsents);
        },
        leaveAfter,
        accountDeleted,
      }}>
      {children}
    </SessionContext>
  );
}
