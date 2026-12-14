import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface ServerConfig {
  apiKey: string;
  projectId: string;
  firestoreDatabaseId: string;
}

export interface VerifyTokenResult {
  valid: boolean;
  uid?: string;
  error?: string;
}

const DICE_VALUES = [1, 2, 3, 5, 9] as const;
const DICE_WEIGHTS_BPS = [2933, 3534, 2933, 300, 300] as const;
const TOTAL_DICE_BPS = 10000;

let cachedDiskConfig: {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
} | null = null;

function readFirebaseConfigFromDisk(): {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
} {
  if (cachedDiskConfig) return cachedDiskConfig;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8');
      const parsed = JSON.parse(raw) as {
        apiKey?: string;
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      cachedDiskConfig = parsed;
      return parsed;
    }
  } catch {
    // Ignore missing or unreadable local file
  }
  cachedDiskConfig = {};
  return cachedDiskConfig;
}

export function getServerFirebaseConfig(): ServerConfig {
  const disk = readFirebaseConfigFromDisk();
  const apiKey = (
    process.env.VITE_FIREBASE_API_KEY ||
    process.env.FIREBASE_API_KEY ||
    disk.apiKey ||
    ''
  ).trim();
  const projectId = (
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    disk.projectId ||
    ''
  ).trim();
  const firestoreDatabaseId = (
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    disk.firestoreDatabaseId ||
    '(default)'
  ).trim();
  return { apiKey, projectId, firestoreDatabaseId };
}

/**
 * Generates an authoritative weighted die roll ([1, 2, 3, 5, 9] summing to 100.00%) using Node's CSPRNG.
 */
export function rollAuthoritativeDie(): number {
  let threshold = crypto.randomInt(0, TOTAL_DICE_BPS);
  for (let i = 0; i < DICE_VALUES.length; i++) {
    threshold -= DICE_WEIGHTS_BPS[i];
    if (threshold < 0) {
      return DICE_VALUES[i];
    }
  }
  return DICE_VALUES[DICE_VALUES.length - 1];
}

export function isValidRoomCode(code: unknown): code is string {
  return typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code);
}

export async function verifyFirebaseIdToken(
  idToken: string,
  apiKey: string
): Promise<VerifyTokenResult> {
  if (!idToken || idToken.length < 20 || idToken.length > 4096) {
    return { valid: false, error: 'Missing or malformed authorization token.' };
  }
  if (!apiKey) {
    return { valid: false, error: 'Firebase API key is not configured on the server.' };
  }

  try {
    const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const payload = (await res.json()) as {
      users?: Array<{ localId?: string }>;
      error?: { message?: string };
    };
    if (!res.ok || !payload.users?.[0]?.localId) {
      return {
        valid: false,
        error: payload.error?.message || 'Invalid Firebase authentication session.',
      };
    }
    return { valid: true, uid: payload.users[0].localId };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Unable to verify Firebase ID token.',
    };
  }
}

interface FirestoreRestValue {
  stringValue?: string;
  integerValue?: string | number;
  doubleValue?: number;
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
}

function readFsNumber(val: FirestoreRestValue | undefined): number | null {
  if (!val) return null;
  if (val.integerValue !== undefined) {
    const parsed = Number(val.integerValue);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof val.doubleValue === 'number' && Number.isFinite(val.doubleValue)) {
    return val.doubleValue;
  }
  return null;
}

export async function handleAuthoritativeRoll(params: {
  idToken: string;
  roomCode: string;
}): Promise<{
  status: number;
  body: Record<string, unknown>;
}> {
  if (!isValidRoomCode(params.roomCode)) {
    return { status: 400, body: { ok: false, error: 'Invalid 6-character room code.' } };
  }

  const cfg = getServerFirebaseConfig();
  const authCheck = await verifyFirebaseIdToken(params.idToken, cfg.apiKey);
  if (!authCheck.valid || !authCheck.uid) {
    return { status: 401, body: { ok: false, error: authCheck.error || 'Unauthorized' } };
  }

  // Verify live room state against Cloud Firestore REST API using the caller's verified ID token (subject to firestore.rules)
  if (cfg.projectId && cfg.firestoreDatabaseId) {
    try {
      const fsEndpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        cfg.projectId
      )}/databases/${encodeURIComponent(
        cfg.firestoreDatabaseId
      )}/documents/rooms/${encodeURIComponent(params.roomCode)}`;

      const roomRes = await fetch(fsEndpoint, {
        headers: {
          Authorization: `Bearer ${params.idToken}`,
        },
      });

      if (roomRes.status === 404) {
        return { status: 404, body: { ok: false, error: 'Room not found.' } };
      }
      if (!roomRes.ok) {
        return { status: 403, body: { ok: false, error: 'Unable to validate room state.' } };
      }

      const docJson = (await roomRes.json()) as {
        fields?: Record<string, FirestoreRestValue>;
      };
      const fields = docJson.fields || {};
      const status = fields.status?.stringValue;
      const gameFields = fields.game?.mapValue?.fields;
      const seatFields = fields.seats?.mapValue?.fields;

      if (status !== 'playing' || !gameFields) {
        return { status: 409, body: { ok: false, error: 'Match is not currently active.' } };
      }

      const activeIdx = readFsNumber(gameFields.currentPlayerIndex);
      const turnPhase = gameFields.turnPhase?.stringValue;
      const seatUid =
        activeIdx !== null ? seatFields?.[String(activeIdx)]?.stringValue : undefined;

      if (activeIdx === null || seatUid !== authCheck.uid) {
        return { status: 403, body: { ok: false, error: 'Not your turn to roll.' } };
      }
      if (turnPhase !== 'IDLE_TO_ROLL') {
        return { status: 409, body: { ok: false, error: 'Dice roll already in progress.' } };
      }
    } catch (err) {
      return {
        status: 502,
        body: {
          ok: false,
          error: err instanceof Error ? err.message : 'Room verification failed.',
        },
      };
    }
  }

  const roll = rollAuthoritativeDie();
  const rollNonce = crypto.randomBytes(8).toString('hex');
  return {
    status: 200,
    body: {
      ok: true,
      roll,
      rollNonce,
      uid: authCheck.uid,
      serverTimestamp: Date.now(),
      authority: 'server-rng-firestore-tx',
    },
  };
}
