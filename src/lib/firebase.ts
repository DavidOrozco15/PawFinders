import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  // @ts-expect-error Existe en React Native, pero Firebase no la incluye en sus tipos.
  getReactNativePersistence,
  initializeAuth,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { Platform } from 'react-native';

import { emulators } from '../../firebase.json';

import { getEmulatorHost } from './emulator-host';

/** Los proyectos que empiezan por "demo-" solo existen en los emuladores: no cobran ni piden cuenta. */
const demoConfig: FirebaseOptions = {
  apiKey: 'demo-key',
  projectId: 'demo-pawfinders',
  storageBucket: 'demo-pawfinders.appspot.com',
};

const realConfig: FirebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
};

if (!__DEV__ && !realConfig.projectId) {
  throw new Error('Faltan las variables EXPO_PUBLIC_FIREBASE_*. Mira .env.example.');
}

const app = initializeApp(__DEV__ ? demoConfig : realConfig);

export const auth =
  Platform.OS === 'web'
    ? getAuth(app)
    : initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
// Los correos de Firebase salen en español.
auth.languageCode = 'es';
export const db = getFirestore(app);
export const storage = getStorage(app);
// Sin internet, Firebase insistiría 10 minutos antes de avisar que la foto no subió.
storage.maxUploadRetryTime = 20_000;

if (__DEV__) {
  const host = getEmulatorHost(Constants.expoConfig?.hostUri, Platform.OS);
  connectAuthEmulator(auth, `http://${host}:${emulators.auth.port}`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, emulators.firestore.port);
  connectStorageEmulator(storage, host, emulators.storage.port);
}
