const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes ambiguous 0/O/1/I
const SESSION_STORAGE_KEY = 'changapo_online_session_v1';

export interface StoredOnlineSession {
  roomCode: string;
  playerName: string;
}

export function isValidRoomCodeFormat(code: string): boolean {
  return /^[A-Z2-9]{6}$/.test(code);
}

export function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function sanitizePlayerName(raw: string, fallback = 'Player'): string {
  const trimmed = raw.trim().slice(0, 14);
  return trimmed || fallback;
}

export function saveOnlineSession(session: StoredOnlineSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function loadOnlineSession(): StoredOnlineSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredOnlineSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      isValidRoomCodeFormat(parsed.roomCode) &&
      typeof parsed.playerName === 'string'
    ) {
      return { roomCode: parsed.roomCode, playerName: parsed.playerName };
    }
    return null;
  } catch {
    return null;
  }
}
