import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { emulators } from '../../firebase.json';

import { getEmulatorHost } from './emulator-host';

/** Al programar, el sitio sale del computador y solo abre en la misma red wifi. */
export const WEB_URL = __DEV__
  ? `http://${getEmulatorHost(Constants.expoConfig?.hostUri, Platform.OS)}:${emulators.hosting.port}`
  : `https://${process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID}.web.app`;

/** CON-09: página pública de una publicación. La arma `functions/index.js`. */
export const getPostUrl = (id: string) => `${WEB_URL}/p/${id}`;
