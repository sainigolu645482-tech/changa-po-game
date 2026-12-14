import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
} from 'firebase/auth';
import { Firestore, doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletConfig from '../firebase-applet-config.json';

export interface ResolvedFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export interface FirebaseAvailability {
  hasCoreConfig: boolean;
  isFirestoreReady: boolean;
  projectId: string;
  firestoreDatabaseId: string;
  missingItems: string[];
}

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

function cleanEnv(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

export function getResolvedFirebaseConfig(): ResolvedFirebaseConfig {
  const disk = appletConfig as Partial<ResolvedFirebaseConfig>;
  const viteEnv = (import.meta as { env?: Record<string, unknown> }).env ?? {};
  return {
    apiKey: cleanEnv(viteEnv.VITE_FIREBASE_API_KEY) || cleanEnv(disk.apiKey),
    authDomain: cleanEnv(viteEnv.VITE_FIREBASE_AUTH_DOMAIN) || cleanEnv(disk.authDomain),
    projectId: cleanEnv(viteEnv.VITE_FIREBASE_PROJECT_ID) || cleanEnv(disk.projectId),
    storageBucket:
      cleanEnv(viteEnv.VITE_FIREBASE_STORAGE_BUCKET) || cleanEnv(disk.storageBucket),
    messagingSenderId:
      cleanEnv(viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
      cleanEnv(disk.messagingSenderId),
    appId: cleanEnv(viteEnv.VITE_FIREBASE_APP_ID) || cleanEnv(disk.appId),
    firestoreDatabaseId: cleanEnv(disk.firestoreDatabaseId) || undefined,
  };
}

export function getFirebaseAvailability(): FirebaseAvailability {
  const cfg = getResolvedFirebaseConfig();
  const missingItems: string[] = [];
  if (!cfg.apiKey) missingItems.push('apiKey');
  if (!cfg.projectId) missingItems.push('projectId');
  if (!cfg.appId) missingItems.push('appId');

  const hasCoreConfig = missingItems.length === 0;
  return {
    hasCoreConfig,
    isFirestoreReady: hasCoreConfig && Boolean(firestoreDb),
    projectId: cfg.projectId,
    firestoreDatabaseId: cfg.firestoreDatabaseId || '(default)',
    missingItems,
  };
}

const resolvedConfig = getResolvedFirebaseConfig();

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firestoreDb: Firestore | null = null;

if (resolvedConfig.apiKey && resolvedConfig.projectId && resolvedConfig.appId) {
  firebaseApp =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          apiKey: resolvedConfig.apiKey,
          authDomain: resolvedConfig.authDomain,
          projectId: resolvedConfig.projectId,
          storageBucket: resolvedConfig.storageBucket,
          messagingSenderId: resolvedConfig.messagingSenderId,
          appId: resolvedConfig.appId,
        });

  firebaseAuth = getAuth(firebaseApp);
  firestoreDb = resolvedConfig.firestoreDatabaseId
    ? getFirestore(firebaseApp, resolvedConfig.firestoreDatabaseId)
    : getFirestore(firebaseApp);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const user = firebaseAuth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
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

export type FirestoreConnectionStatus = {
  ok: boolean;
  reason?: 'NOT_CONFIGURED' | 'OFFLINE' | 'ERROR';
  message?: string;
};

let cachedConnStatus: FirestoreConnectionStatus | null = null;
let inflightConnPromise: Promise<FirestoreConnectionStatus> | null = null;

export async function testFirestoreConnection(
  forceRetry = false
): Promise<FirestoreConnectionStatus> {
  if (!firestoreDb) {
    return {
      ok: false,
      reason: 'NOT_CONFIGURED',
      message: 'Cloud Firestore configure nahi hai.',
    };
  }
  if (!forceRetry && cachedConnStatus?.ok) {
    return cachedConnStatus;
  }
  if (!forceRetry && inflightConnPromise) {
    return inflightConnPromise;
  }

  const runProbe = async (): Promise<FirestoreConnectionStatus> => {
    try {
      await getDocFromServer(doc(firestoreDb!, 'test', 'connection'));
      cachedConnStatus = { ok: true };
      return cachedConnStatus;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('the client is offline')) {
        return {
          ok: false,
          reason: 'OFFLINE',
          message: 'Internet ya Firebase Firestore connection available nahi hai.',
        };
      }
      // Missing document / permission denied on non-existent probe still means server reachable
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        cachedConnStatus = { ok: true };
        return cachedConnStatus;
      }
      return {
        ok: false,
        reason: 'ERROR',
        message: msg,
      };
    } finally {
      inflightConnPromise = null;
    }
  };

  inflightConnPromise = runProbe();
  return inflightConnPromise;
}

// Validate Firestore SDK connection at boot without blocking offline gameplay
if (typeof window !== 'undefined') {
  void testFirestoreConnection();
}

export { firebaseApp, firebaseAuth, firestoreDb };

export type AuthCheckResult =
  | { ok: true; user: User }
  | {
      ok: false;
      reason: 'MISSING_CONFIG' | 'ANON_AUTH_DISABLED' | 'NETWORK_ERROR' | 'POPUP_CANCELLED' | 'UNKNOWN';
      message: string;
    };

function waitForInitialAuthUser(auth: Auth): Promise<User | null> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    const timer = globalThis.setTimeout(() => {
      unsub();
      resolve(auth.currentUser);
    }, 1800);
    const unsub = onAuthStateChanged(auth, (user) => {
      globalThis.clearTimeout(timer);
      unsub();
      resolve(user);
    });
  });
}

export async function ensureAnonymousPlayer(forceGuest = false): Promise<AuthCheckResult> {
  const availability = getFirebaseAvailability();
  if (!availability.isFirestoreReady || !firebaseAuth || !firestoreDb) {
    return {
      ok: false,
      reason: 'MISSING_CONFIG',
      message: 'Cloud Firestore configuration missing hai.',
    };
  }

  const hydratedUser = await waitForInitialAuthUser(firebaseAuth);
  if (hydratedUser && (hydratedUser.isAnonymous || !forceGuest)) {
    return { ok: true, user: hydratedUser };
  }

  try {
    if (forceGuest && hydratedUser && !hydratedUser.isAnonymous) {
      await firebaseAuth.signOut();
    }
    const credential = await signInAnonymously(firebaseAuth);
    return { ok: true, user: credential.user };
  } catch (err) {
    const code = (err as { code?: string; message?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    if (
      code === 'auth/admin-restricted-operation' ||
      code === 'auth/operation-not-allowed' ||
      msg.includes('ADMIN_ONLY_OPERATION')
    ) {
      return {
        ok: false,
        reason: 'ANON_AUTH_DISABLED',
        message:
          'Guest Anonymous Login abhi Firebase Console me disabled hai. Firebase Console → Authentication → Sign-in method → Anonymous Enable karein, ya Google se Login karein.',
      };
    }
    if (code === 'auth/network-request-failed') {
      return {
        ok: false,
        reason: 'NETWORK_ERROR',
        message: 'Firebase Authentication tak connection nahi ho paya. Internet check karein.',
      };
    }
    return {
      ok: false,
      reason: 'UNKNOWN',
      message: msg || 'Guest authentication failed.',
    };
  }
}

export async function ensureAuthenticatedPlayer(): Promise<AuthCheckResult> {
  return ensureAnonymousPlayer(false);
}

export function signInAsGuestInBackground(): void {
  if (typeof window === 'undefined' || !firebaseAuth || firebaseAuth.currentUser) return;
  void waitForInitialAuthUser(firebaseAuth).then((existing) => {
    if (existing || !firebaseAuth) return;
    void signInAnonymously(firebaseAuth).catch(() => {
      // Silent background warmup; errors surface cleanly if user enters Online Guest flow
    });
  });
}

export async function signInWithGooglePlayer(): Promise<AuthCheckResult> {
  const availability = getFirebaseAvailability();
  if (!availability.isFirestoreReady || !firebaseAuth || !firestoreDb) {
    return {
      ok: false,
      reason: 'MISSING_CONFIG',
      message: 'Cloud Firestore configuration missing hai.',
    };
  }

  const hydratedUser = await waitForInitialAuthUser(firebaseAuth);
  if (hydratedUser && !hydratedUser.isAnonymous) {
    return { ok: true, user: hydratedUser };
  }

  try {
    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(firebaseAuth, provider);
    return { ok: true, user: credential.user };
  } catch (err) {
    const code = (err as { code?: string; message?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return {
        ok: false,
        reason: 'POPUP_CANCELLED',
        message: 'Google Sign-In popup band ho gaya. Dobara koshish karein.',
      };
    }
    if (code === 'auth/network-request-failed') {
      return {
        ok: false,
        reason: 'NETWORK_ERROR',
        message: 'Network error during Google Sign-In.',
      };
    }
    return {
      ok: false,
      reason: 'UNKNOWN',
      message: msg || 'Google Sign-In failed.',
    };
  }
}
