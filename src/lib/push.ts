import { isRunningInExpoGo } from 'expo';
import type * as NotificationsModule from 'expo-notifications';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Platform } from 'react-native';

import { db } from './firebase';

/** Expo Go y el navegador no reciben notificaciones: hace falta la app instalada. */
export const isPushAvailable = Platform.OS === 'android' && !isRunningInExpoGo();

/** Se carga solo donde sirve, porque en Expo Go falla al abrirse. */
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Un import la cargaría siempre.
const getModule = () => require('expo-notifications') as typeof NotificationsModule;

export type PushPermission = 'activo' | 'sin-pedir' | 'negado';

/**
 * Los grupos que Android muestra en los ajustes del teléfono: cada uno se puede silenciar sin perder
 * los demás. Los mismos nombres están en `functions/messages.js`.
 */
async function createChannels() {
  const { AndroidImportance, setNotificationChannelAsync } = getModule();
  const channels = [
    ['mascota', 'Mi mascota y mis respuestas', AndroidImportance.HIGH],
    ['pistas', 'Pistas de mis publicaciones', AndroidImportance.HIGH],
    ['cerca', 'Mascotas perdidas cerca', AndroidImportance.HIGH],
    ['reencuentros', 'Reencuentros en mi zona', AndroidImportance.DEFAULT],
    ['anuncios', 'Eventos, noticias y consejos', AndroidImportance.DEFAULT],
    ['noche', 'De noche, sin sonido', AndroidImportance.LOW],
  ] as const;
  await Promise.all(
    channels.map(([id, name, importance]) => setNotificationChannelAsync(id, { name, importance })),
  );
}

export async function getPushPermission(): Promise<PushPermission> {
  const { granted, canAskAgain } = await getModule().getPermissionsAsync();
  if (granted) return 'activo';
  return canAskAgain ? 'sin-pedir' : 'negado';
}

/** Muestra la pregunta del teléfono. Android la muestra solo si ya existe un canal. */
export async function askForPush(): Promise<PushPermission> {
  await createChannels();
  await getModule().requestPermissionsAsync();
  return getPushPermission();
}

let currentToken: string | null = null;

const saveDevice = (uid: string, token: string) => {
  currentToken = token;
  return setDoc(doc(db, 'devices', token), { uid, updatedAt: serverTimestamp() });
};

/** Anota este teléfono para recibir los avisos de la cuenta. Necesita el permiso. */
export async function registerDevice(uid: string) {
  await createChannels();
  const { data } = await getModule().getDevicePushTokenAsync();
  await saveDevice(uid, String(data));
}

/** Google puede cambiar la dirección del teléfono mientras la app está abierta. */
export function watchDevice(uid: string) {
  const subscription = getModule().addPushTokenListener(({ data }) => {
    saveDevice(uid, String(data)).catch(() => {});
  });
  return () => subscription.remove();
}

const DEADLINE = 4_000;

/**
 * Al cerrar la sesión, este teléfono deja de recibir los avisos de la cuenta. Sin internet no se puede
 * borrar, pero la cuenta que entre después lo reemplaza.
 */
export async function forgetDevice() {
  if (!isPushAvailable || !currentToken) return;
  const token = currentToken;
  currentToken = null;
  await Promise.race([
    deleteDoc(doc(db, 'devices', token)).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, DEADLINE)),
  ]);
  await getModule()
    .dismissAllNotificationsAsync()
    .catch(() => {});
}

/** Con la app abierta también se muestran. */
export const showInForeground = () =>
  getModule().setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

type Response = NotificationsModule.NotificationResponse | null;

/** Pantalla que pide una notificación, o `null` si no trae una de la app. */
export function getPushPath(response: Response): string | null {
  const path = response?.notification.request.content.data?.path;
  return typeof path === 'string' && /^\/[\w/-]+$/.test(path) ? path : null;
}

/** Avisa la pantalla de cada notificación que se toca, también de la que abrió la app. */
export function watchTaps(onTap: (path: string) => void) {
  const { addNotificationResponseReceivedListener, clearLastNotificationResponse, ...module } =
    getModule();
  const open = (response: Response) => {
    const path = getPushPath(response);
    if (!path) return;
    clearLastNotificationResponse();
    onTap(path);
  };
  open(module.getLastNotificationResponse());
  const subscription = addNotificationResponseReceivedListener(open);
  return () => subscription.remove();
}
