import {
  FirebaseApp,
  deleteApp,
  getApps,
  initializeApp,
} from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import {
  Firestore,
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

interface AppletFirebaseConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

const rawConfig = appletFirebaseConfig as AppletFirebaseConfig;

const firebaseConfig = {
  apiKey: rawConfig.apiKey || '',
  authDomain: rawConfig.authDomain || '',
  projectId: rawConfig.projectId || '',
  storageBucket: rawConfig.storageBucket || '',
  messagingSenderId: rawConfig.messagingSenderId || '',
  appId: rawConfig.appId || '',
};

const firestoreDatabaseId = rawConfig.firestoreDatabaseId || '(default)';

const missingFirebaseFields = [
  !firebaseConfig.apiKey && 'apiKey',
  !firebaseConfig.authDomain && 'authDomain',
  !firebaseConfig.projectId && 'projectId',
  !firebaseConfig.appId && 'appId',
].filter((key): key is string => Boolean(key));

export const isFirebaseConfigured = missingFirebaseFields.length === 0;

export const firebaseConfigError = isFirebaseConfigured
  ? null
  : `Missing Firebase configuration (${missingFirebaseFields.join(', ')}) in firebase-applet-config.json.`;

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
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      auth = getAuth(firebaseApp);
    }
  }

  db = getFirestore(firebaseApp, firestoreDatabaseId);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined' && isFirebaseConfigured) {
  void testConnection();
}

export { firebaseApp, auth, db, firestoreDatabaseId };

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
  const secDb = getFirestore(secApp, firestoreDatabaseId);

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
