import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  browserPopupRedirectResolver,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import workspaceFirebaseConfig from '../../firebase-applet-config.json';

export const SHEETS_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
] as const;

const WORKSPACE_APP_NAME = 'google-workspace-sheets';

let workspaceApp: FirebaseApp | null = null;
let workspaceAuth: Auth | null = null;

function getWorkspaceAuth(): Auth {
  if (workspaceAuth) return workspaceAuth;

  const existing = getApps().find((a) => a.name === WORKSPACE_APP_NAME);
  workspaceApp = existing ?? initializeApp(workspaceFirebaseConfig, WORKSPACE_APP_NAME);

  if (existing) {
    workspaceAuth = getAuth(workspaceApp);
  } else {
    try {
      workspaceAuth = initializeAuth(workspaceApp, {
        persistence: inMemoryPersistence,
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      workspaceAuth = getAuth(workspaceApp);
    }
  }

  return workspaceAuth;
}

const provider = new GoogleAuthProvider();
for (const scope of SHEETS_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  const auth = getWorkspaceAuth();
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleSheets(): Promise<{
  user: User;
  accessToken: string;
}> {
  const auth = getWorkspaceAuth();
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in did not return a spreadsheet access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getSheetsAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearSheetsAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleSheets(): Promise<void> {
  const auth = getWorkspaceAuth();
  cachedAccessToken = null;
  await signOut(auth);
}
