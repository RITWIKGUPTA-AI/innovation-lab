import {
  FirebaseApp,
  deleteApp,
  getApp,
  getApps,
  initializeApp,
} from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';

interface RuntimeFirebaseConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

declare global {
  interface Window {
    __INNOLAB_FIREBASE_CONFIG__?: RuntimeFirebaseConfig;
  }
}

function cleanConfigValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

function readConfigValue(runtimeValue: string | undefined, envValue: unknown): string {
  return cleanConfigValue(envValue) || cleanConfigValue(runtimeValue);
}

const runtimeConfig =
  typeof window !== 'undefined' ? window.__INNOLAB_FIREBASE_CONFIG__ : undefined;

const firebaseConfig = {
  apiKey: readConfigValue(runtimeConfig?.apiKey, import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: readConfigValue(
    runtimeConfig?.authDomain,
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN
  ),
  projectId: readConfigValue(
    runtimeConfig?.projectId,
    import.meta.env.VITE_FIREBASE_PROJECT_ID
  ),
  storageBucket: readConfigValue(
    runtimeConfig?.storageBucket,
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET
  ),
  messagingSenderId: readConfigValue(
    runtimeConfig?.messagingSenderId,
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID
  ),
  appId: readConfigValue(runtimeConfig?.appId, import.meta.env.VITE_FIREBASE_APP_ID),
};

const missingFirebaseVars = [
  !firebaseConfig.apiKey && 'VITE_FIREBASE_API_KEY',
  !firebaseConfig.authDomain && 'VITE_FIREBASE_AUTH_DOMAIN',
  !firebaseConfig.projectId && 'VITE_FIREBASE_PROJECT_ID',
  !firebaseConfig.storageBucket && 'VITE_FIREBASE_STORAGE_BUCKET',
  !firebaseConfig.messagingSenderId && 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  !firebaseConfig.appId && 'VITE_FIREBASE_APP_ID',
].filter((key): key is string => Boolean(key));

export const isFirebaseConfigured = missingFirebaseVars.length === 0;

export const firebaseConfigError = isFirebaseConfigured
  ? null
  : `Missing Firebase environment variables (${missingFirebaseVars.join(', ')}). Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, and VITE_FIREBASE_APP_ID in your project Settings / Environment Variables (or local .env file) and restart or republish the app.`;

let firebaseApp: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  const existingDefault = getApps().find((a) => a.name === '[DEFAULT]');
  firebaseApp = existingDefault ?? initializeApp(firebaseConfig);

  if (existingDefault) {
    auth = getAuth(firebaseApp);
  } else {
    try {
      auth = initializeAuth(firebaseApp, {
        persistence: [
          indexedDBLocalPersistence,
          browserLocalPersistence,
          browserSessionPersistence,
          inMemoryPersistence,
        ],
      });
    } catch {
      auth = getAuth(firebaseApp);
    }
  }

  db = getFirestore(firebaseApp);
}

export { firebaseApp, auth, db };

export async function createSecondaryFirebaseSession(): Promise<{
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  cleanup: () => Promise<void>;
}> {
  if (!isFirebaseConfigured) {
    throw new Error(firebaseConfigError || 'Firebase is not configured.');
  }

  const appName = `secondary-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const secApp = initializeApp(firebaseConfig, appName);
  const secAuth = initializeAuth(secApp, {
    persistence: inMemoryPersistence,
  });
  const secDb = getFirestore(secApp);

  const cleanup = async () => {
    try {
      await secAuth.signOut();
    } catch {
      // Ignore cleanup sign-out errors
    }
    try {
      await deleteApp(secApp);
    } catch {
      // Ignore cleanup app-deletion errors
    }
  };

  return { app: secApp, auth: secAuth, db: secDb, cleanup };
}
