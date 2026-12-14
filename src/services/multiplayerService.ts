import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  GAME_RULES,
  PLAYERS_CONFIG,
  PlayerCount,
  getActivePlayerIndices,
} from '../config/gameConfig';
import {
  CaptureEvent,
  GameState,
  TurnPhase,
  TurnReason,
  applyMoveOutcome,
  computeStepProgressSequence,
  createInitialGameState,
  getLegalMoves,
  resolveNoMovesTurn,
} from '../engine/gameEngine';
import {
  OperationType,
  ensureAuthenticatedPlayer,
  firebaseAuth,
  firestoreDb,
  getFirebaseAvailability,
  handleFirestoreError,
} from '../firebase';

import {
  StoredOnlineSession,
  generateRoomCode,
  isValidRoomCodeFormat,
  loadOnlineSession,
  sanitizePlayerName,
  saveOnlineSession,
} from '../utils/onlineSession';

export type { StoredOnlineSession };
export {
  generateRoomCode,
  isValidRoomCodeFormat,
  loadOnlineSession,
  sanitizePlayerName,
  saveOnlineSession,
};

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export type RoomStatus = 'waiting' | 'playing' | 'finished';
export type RoomMode = 'friends' | 'random';

export interface OnlinePlayerRecord {
  uid: string;
  name: string;
  colorIndex: number | null;
  ready: boolean;
  connected: boolean;
  joinedAt: number;
  lastSeen: number;
}

export interface OnlineGameEvent {
  seq: number;
  type: 'roll' | 'move' | 'no_moves' | 'victory';
  actorUid: string;
  playerIndex: number;
  roll: number;
  hasLegalMoves?: boolean;
  rollNonce?: string;
  tokenId?: string;
  fromProgress?: number;
  toProgress?: number;
  stepSeq?: number[];
  captureEvents?: CaptureEvent[];
  finishedToken?: boolean;
  wonGame?: boolean;
  earnedExtraTurn?: boolean;
  timestamp: number;
}

export interface OnlineGameRecord {
  activePlayerIndices: number[];
  currentPlayerIndex: number;
  turnPhase: Exclude<TurnPhase, 'ROLLING' | 'MOVING'>;
  currentRoll: number | null;
  lastRolls: Record<string, number | null>;
  tokens: Record<string, number>;
  winnerIndex: number | null;
  turnReason: TurnReason;
  bonusKey: 'cut' | 'goal' | 'roll' | null;
  bonusValue: number | null;
  actionSeq: number;
  lastEvent: OnlineGameEvent | null;
}

export interface OnlineRoomRecord {
  code: string;
  hostUid: string;
  mode: RoomMode;
  playerCount: PlayerCount;
  status: RoomStatus;
  playerUids: string[];
  createdAt?: Timestamp | number | null;
  updatedAt?: Timestamp | number | null;
  expiresAt: number;
  players: Record<string, OnlinePlayerRecord>;
  seats: Record<string, string>;
  game?: OnlineGameRecord | null;
}

function isFirebaseSdkError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'code' in err &&
      typeof (err as { code?: unknown }).code === 'string'
  );
}

export function serializeGameStateForFirestore(
  state: GameState,
  actionSeq: number,
  lastEvent: OnlineGameEvent | null
): OnlineGameRecord {
  const lastRolls: Record<string, number | null> = {};
  for (let i = 0; i < PLAYERS_CONFIG.length; i++) {
    lastRolls[String(i)] = state.lastRolls[i] ?? null;
  }

  const tokens: Record<string, number> = {};
  for (const t of state.tokens) {
    tokens[t.id] = t.progress;
  }

  const normalizedPhase: Exclude<TurnPhase, 'ROLLING' | 'MOVING'> =
    state.turnPhase === 'ROLLING' || state.turnPhase === 'MOVING'
      ? 'IDLE_TO_ROLL'
      : state.turnPhase;

  return {
    activePlayerIndices: [...state.activePlayerIndices],
    currentPlayerIndex: state.currentPlayerIndex,
    turnPhase: normalizedPhase,
    currentRoll: state.currentRoll,
    lastRolls,
    tokens,
    winnerIndex: state.winnerIndex,
    turnReason: state.turnReason,
    bonusKey: state.bonusKey,
    bonusValue: state.bonusValue,
    actionSeq,
    lastEvent,
  };
}

// Keep backward-compatible alias for unit checks / imports
export const serializeGameStateForRtdb = serializeGameStateForFirestore;

export function deserializeGameStateFromFirestore(
  record: OnlineGameRecord,
  playerCount: PlayerCount
): GameState {
  const activeIndices =
    Array.isArray(record.activePlayerIndices) && record.activePlayerIndices.length >= 2
      ? record.activePlayerIndices
      : getActivePlayerIndices(playerCount);

  const tokens = [];
  for (const pIndex of activeIndices) {
    const playerCfg = PLAYERS_CONFIG[pIndex];
    for (let slot = 0; slot < GAME_RULES.tokensPerPlayer; slot++) {
      const id = `${playerCfg.id}-t${slot}`;
      const progress =
        typeof record.tokens?.[id] === 'number'
          ? record.tokens[id]
          : GAME_RULES.homeProgress;
      tokens.push({
        id,
        playerIndex: pIndex,
        slotIndex: slot,
        progress,
      });
    }
  }

  const lastRolls = PLAYERS_CONFIG.map((_, idx) => {
    const val = record.lastRolls?.[String(idx)];
    return typeof val === 'number' ? val : null;
  });

  return {
    activePlayerIndices: activeIndices,
    currentPlayerIndex:
      typeof record.currentPlayerIndex === 'number'
        ? record.currentPlayerIndex
        : activeIndices[0],
    turnPhase: record.turnPhase || 'IDLE_TO_ROLL',
    currentRoll: typeof record.currentRoll === 'number' ? record.currentRoll : null,
    lastRolls,
    tokens,
    winnerIndex: typeof record.winnerIndex === 'number' ? record.winnerIndex : null,
    turnReason: record.turnReason || 'normal',
    bonusKey: record.bonusKey ?? null,
    bonusValue: typeof record.bonusValue === 'number' ? record.bonusValue : null,
  };
}

export const deserializeGameStateFromRtdb = deserializeGameStateFromFirestore;

function requireFirestore() {
  const availability = getFirebaseAvailability();
  if (!availability.isFirestoreReady || !firestoreDb) {
    throw new Error(
      'Cloud Firestore configured nahi hai. Kripya Firebase setup check karein.'
    );
  }
  return firestoreDb;
}

async function requireAuthUid(): Promise<string> {
  const authRes = await ensureAuthenticatedPlayer();
  if (!authRes.ok) {
    throw new Error(authRes.message);
  }
  return authRes.user.uid;
}

export async function createRoom(params: {
  playerName: string;
  playerCount: PlayerCount;
  preferredColorIndex?: number;
  mode?: RoomMode;
}): Promise<{ roomCode: string; uid: string }> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  const activeIndices = getActivePlayerIndices(params.playerCount);
  const chosenColor =
    params.preferredColorIndex !== undefined &&
    activeIndices.includes(params.preferredColorIndex)
      ? params.preferredColorIndex
      : activeIndices[0];

  const cleanName = sanitizePlayerName(params.playerName, 'Host');
  const now = Date.now();

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateRoomCode();
    const path = `rooms/${code}`;
    const roomRef = doc(db, 'rooms', code);

    let existingSnap;
    try {
      existingSnap = await getDoc(roomRef);
    } catch (err) {
      // Permission denied on getDoc means an active 'playing' room already exists at that code
      if (isFirebaseSdkError(err) && (err as { code?: string }).code === 'permission-denied') {
        continue;
      }
      if (isFirebaseSdkError(err)) {
        handleFirestoreError(err, OperationType.GET, path);
      }
      throw err;
    }

    if (existingSnap.exists()) {
      const oldData = existingSnap.data() as OnlineRoomRecord;
      if (oldData.expiresAt && oldData.expiresAt < now && oldData.hostUid === uid && oldData.status === 'waiting') {
        await deleteDoc(roomRef).catch(() => {});
      } else {
        continue;
      }
    }

    const roomPayload = {
      code,
      hostUid: uid,
      mode: params.mode ?? 'friends',
      playerCount: params.playerCount,
      status: 'waiting' as RoomStatus,
      playerUids: [uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      expiresAt: now + ROOM_TTL_MS,
      players: {
        [uid]: {
          uid,
          name: cleanName,
          colorIndex: chosenColor,
          ready: true,
          connected: true,
          joinedAt: now,
          lastSeen: now,
        },
      },
      seats: {
        [String(chosenColor)]: uid,
      },
    };

    try {
      await setDoc(roomRef, roomPayload);
    } catch (err) {
      if (isFirebaseSdkError(err)) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
      throw err;
    }

    saveOnlineSession({ roomCode: code, playerName: cleanName });
    return { roomCode: code, uid };
  }

  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinRoom(params: {
  roomCode: string;
  playerName: string;
}): Promise<{ roomCode: string; uid: string; reconnected: boolean }> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  const code = params.roomCode.trim().toUpperCase();

  if (!isValidRoomCodeFormat(code)) {
    throw new Error('Please enter a valid 6-character room code.');
  }

  const path = `rooms/${code}`;
  const roomRef = doc(db, 'rooms', code);
  const cleanName = sanitizePlayerName(params.playerName, 'Player');
  let reconnected = false;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        throw new Error('Room not found. Please verify the room code.');
      }

      const room = snap.data() as OnlineRoomRecord;
      const now = Date.now();

      if (room.expiresAt && room.expiresAt < now) {
        throw new Error('This room has expired. Please create a new room.');
      }

      // Reconnection path: preserve existing identity & seat even during an active match
      if (room.players && room.players[uid]) {
        reconnected = true;
        const nextPlayers = {
          ...room.players,
          [uid]: {
            ...room.players[uid],
            connected: true,
            lastSeen: now,
          },
        };
        if (room.status === 'waiting') {
          tx.update(roomRef, {
            players: nextPlayers,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(roomRef, {
            players: nextPlayers,
            updatedAt: serverTimestamp(),
          });
        }
        saveOnlineSession({ roomCode: code, playerName: room.players[uid].name || cleanName });
        return;
      }

      if (room.status !== 'waiting') {
        throw new Error('This match has already started.');
      }

      const currentUids = Array.isArray(room.playerUids)
        ? room.playerUids
        : Object.keys(room.players || {});
      if (currentUids.length >= room.playerCount) {
        throw new Error('Room is full. All player slots are already occupied.');
      }

      const activeIndices = getActivePlayerIndices(room.playerCount);
      const existingSeats = room.seats || {};
      const availableColor = activeIndices.find((idx) => !existingSeats[String(idx)]);
      if (availableColor === undefined) {
        throw new Error('Room is full. No player color slots remain.');
      }

      const nextPlayerUids = [...currentUids, uid];
      const nextSeats = {
        ...existingSeats,
        [String(availableColor)]: uid,
      };
      const nextPlayers = {
        ...(room.players || {}),
        [uid]: {
          uid,
          name: cleanName,
          colorIndex: availableColor,
          ready: false,
          connected: true,
          joinedAt: now,
          lastSeen: now,
        },
      };

      tx.update(roomRef, {
        playerUids: nextPlayerUids,
        seats: nextSeats,
        players: nextPlayers,
        updatedAt: serverTimestamp(),
        expiresAt: now + ROOM_TTL_MS,
      });

      saveOnlineSession({ roomCode: code, playerName: cleanName });
    });
  } catch (err) {
    if (isFirebaseSdkError(err)) {
      const fbCode = (err as { code?: string }).code;
      if (fbCode === 'permission-denied') {
        throw new Error('Room unavailable or match has already started.');
      }
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }

  return { roomCode: code, uid, reconnected };
}

export async function selectRoomColor(
  roomCode: string,
  targetColorIndex: number
): Promise<void> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error('Room not found.');

      const room = snap.data() as OnlineRoomRecord;
      if (room.status !== 'waiting') throw new Error('Cannot switch colors after game starts.');

      const activeIndices = getActivePlayerIndices(room.playerCount);
      if (!activeIndices.includes(targetColorIndex)) {
        throw new Error('Selected color is not active for this room size.');
      }

      const me = room.players?.[uid];
      if (!me) throw new Error('You are not a member of this room.');
      if (me.colorIndex === targetColorIndex) return;

      const existingSeats = { ...(room.seats || {}) };
      const currentOccupant = existingSeats[String(targetColorIndex)];
      if (currentOccupant && currentOccupant !== uid) {
        throw new Error('That color was just chosen by another player.');
      }

      if (me.colorIndex !== null) {
        delete existingSeats[String(me.colorIndex)];
      }
      existingSeats[String(targetColorIndex)] = uid;

      const nextPlayers = {
        ...room.players,
        [uid]: {
          ...me,
          colorIndex: targetColorIndex,
          lastSeen: Date.now(),
        },
      };

      tx.update(roomRef, {
        seats: existingSeats,
        players: nextPlayers,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (isFirebaseSdkError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export async function setPlayerReady(roomCode: string, ready: boolean): Promise<void> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error('Room not found.');
      const room = snap.data() as OnlineRoomRecord;
      if (room.status !== 'waiting') throw new Error('Match already started.');
      const me = room.players?.[uid];
      if (!me) throw new Error('You are not a member of this room.');

      tx.update(roomRef, {
        [`players.${uid}.ready`]: ready,
        [`players.${uid}.lastSeen`]: Date.now(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (isFirebaseSdkError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export async function startOnlineRoomGame(roomCode: string): Promise<void> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error('Room not found.');

      const room = snap.data() as OnlineRoomRecord;
      if (room.hostUid !== uid) throw new Error('Only the room host can start the match.');
      if (room.status !== 'waiting') throw new Error('Match has already started.');

      const activeIndices = getActivePlayerIndices(room.playerCount);
      const seats = room.seats || {};
      const players = room.players || {};

      for (const idx of activeIndices) {
        const occupantUid = seats[String(idx)];
        if (!occupantUid || !players[occupantUid]) {
          throw new Error('Waiting for all player slots to be filled.');
        }
        if (!players[occupantUid].ready) {
          throw new Error('All joined players must mark Ready before starting.');
        }
      }

      const initial = createInitialGameState(room.playerCount);
      const now = Date.now();
      const initialRecord = serializeGameStateForFirestore(initial, 0, null);

      tx.update(roomRef, {
        status: 'playing',
        game: initialRecord,
        updatedAt: serverTimestamp(),
        expiresAt: now + ROOM_TTL_MS,
      });
    });
  } catch (err) {
    if (isFirebaseSdkError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export async function leaveRoom(roomCode: string): Promise<void> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  saveOnlineSession(null);
  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;

      const room = snap.data() as OnlineRoomRecord;
      const me = room.players?.[uid];
      if (!me) return;

      if (room.status === 'waiting') {
        const remainingUids = Object.keys(room.players || {})
          .filter((id) => id !== uid)
          .sort(
            (a, b) =>
              (room.players[a]?.joinedAt || 0) - (room.players[b]?.joinedAt || 0)
          );

        if (remainingUids.length === 0) {
          tx.delete(roomRef);
          return;
        }

        const nextPlayers = { ...room.players };
        delete nextPlayers[uid];

        const nextSeats = { ...(room.seats || {}) };
        if (me.colorIndex !== null) {
          delete nextSeats[String(me.colorIndex)];
        }

        tx.update(roomRef, {
          playerUids: remainingUids,
          players: nextPlayers,
          seats: nextSeats,
          hostUid: room.hostUid === uid ? remainingUids[0] : room.hostUid,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      // Active/finished match: preserve seat & state for reconnection
      tx.update(roomRef, {
        [`players.${uid}.connected`]: false,
        [`players.${uid}.lastSeen`]: Date.now(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (isFirebaseSdkError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export function subscribeToRoom(
  roomCode: string,
  onRoomUpdate: (room: OnlineRoomRecord | null) => void,
  onError?: (err: Error) => void
): () => void {
  const db = requireFirestore();
  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  const unsubscribe = onSnapshot(
    roomRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onRoomUpdate(null);
        return;
      }
      onRoomUpdate(snapshot.data() as OnlineRoomRecord);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  return unsubscribe;
}

/**
 * Lightweight browser-event presence (visibilitychange, online/offline, pagehide).
 * Avoids polling loops so Firestore read/write usage stays minimal.
 */
export function attachRoomPresence(
  roomCode: string,
  uid: string,
  onConnectionChange?: (isConnected: boolean) => void
): () => void {
  const db = requireFirestore();
  const roomRef = doc(db, 'rooms', roomCode);

  let lastPushedConnected: boolean | null = null;
  let lastPushTime = 0;

  const pushPresence = (connected: boolean) => {
    if (onConnectionChange) onConnectionChange(connected);
    const now = Date.now();
    // Skip redundant consecutive online presence writes within a 20s window
    if (lastPushedConnected === connected && now - lastPushTime < 20_000) {
      return;
    }
    lastPushedConnected = connected;
    lastPushTime = now;
    void updateDoc(roomRef, {
      [`players.${uid}.connected`]: connected,
      [`players.${uid}.lastSeen`]: now,
      updatedAt: serverTimestamp(),
    }).catch(() => {
      // Best-effort presence update; gameplay enforcement uses seat transactions
    });
  };

  const handleOnline = () => pushPresence(true);
  const handleOffline = () => {
    if (onConnectionChange) onConnectionChange(false);
  };
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      pushPresence(navigator.onLine);
    }
  };
  const handlePageHide = () => {
    if (lastPushedConnected === false) return;
    lastPushedConnected = false;
    lastPushTime = Date.now();
    void updateDoc(roomRef, {
      [`players.${uid}.connected`]: false,
      [`players.${uid}.lastSeen`]: lastPushTime,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  };

  if (onConnectionChange) {
    onConnectionChange(typeof navigator !== 'undefined' ? navigator.onLine : true);
  }
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('pagehide', handlePageHide);

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('pagehide', handlePageHide);
  };
}

/**
 * Requests an authoritative server-generated weighted dice roll, then atomically commits
 * the roll & next TurnPhase into Cloud Firestore via runTransaction (enforced by firestore.rules).
 */
export async function performOnlineDiceRoll(roomCode: string): Promise<number> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  const user = firebaseAuth?.currentUser;
  if (!user) throw new Error('Not signed in.');

  const idToken = await user.getIdToken();

  const res = await fetch('/api/multiplayer/roll', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ roomCode }),
  });

  const payload = (await res.json()) as {
    ok?: boolean;
    roll?: number;
    rollNonce?: string;
    serverTimestamp?: number;
    error?: string;
  };

  if (!res.ok || !payload.ok || typeof payload.roll !== 'number') {
    throw new Error(payload.error || 'Authoritative server dice roll failed.');
  }

  const authoritativeRoll = payload.roll;
  const rollNonce = payload.rollNonce || String(Date.now());
  const eventTime = payload.serverTimestamp || Date.now();
  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error('Room no longer exists.');
      const room = snap.data() as OnlineRoomRecord;
      if (room.status !== 'playing' || !room.game) {
        throw new Error('Match is not active.');
      }

      const curr = room.game;
      if (curr.turnPhase !== 'IDLE_TO_ROLL') {
        throw new Error('Dice roll already in progress.');
      }
      if (room.seats?.[String(curr.currentPlayerIndex)] !== uid) {
        throw new Error('Not your turn to roll.');
      }

      const state = deserializeGameStateFromFirestore(curr, room.playerCount);
      const legal = getLegalMoves(state, state.currentPlayerIndex, authoritativeRoll);
      const nextSeq = (curr.actionSeq ?? 0) + 1;

      const nextLastRolls = [...state.lastRolls];
      nextLastRolls[state.currentPlayerIndex] = authoritativeRoll;

      const nextState: GameState = {
        ...state,
        currentRoll: authoritativeRoll,
        lastRolls: nextLastRolls,
        turnPhase: legal.length > 0 ? 'SELECT_TOKEN' : 'NO_MOVES',
        bonusKey: null,
        bonusValue: null,
      };

      const event: OnlineGameEvent = {
        seq: nextSeq,
        type: 'roll',
        actorUid: uid,
        playerIndex: state.currentPlayerIndex,
        roll: authoritativeRoll,
        hasLegalMoves: legal.length > 0,
        rollNonce,
        timestamp: eventTime,
      };

      tx.update(roomRef, {
        game: serializeGameStateForFirestore(nextState, nextSeq, event),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (isFirebaseSdkError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }

  return authoritativeRoll;
}

export async function commitOnlineNoMovesAdvance(
  roomCode: string,
  expectedActionSeq: number
): Promise<void> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = snap.data() as OnlineRoomRecord;
      if (room.status !== 'playing' || !room.game) return;

      const curr = room.game;
      if (curr.actionSeq !== expectedActionSeq) return;
      if (curr.turnPhase !== 'NO_MOVES' || typeof curr.currentRoll !== 'number') return;
      if (room.seats?.[String(curr.currentPlayerIndex)] !== uid) return;

      const state = deserializeGameStateFromFirestore(curr, room.playerCount);
      const nextState = resolveNoMovesTurn(state, curr.currentRoll);
      const nextSeq = curr.actionSeq + 1;

      const event: OnlineGameEvent = {
        seq: nextSeq,
        type: 'no_moves',
        actorUid: uid,
        playerIndex: state.currentPlayerIndex,
        roll: curr.currentRoll,
        timestamp: Date.now(),
      };

      tx.update(roomRef, {
        game: serializeGameStateForFirestore(nextState, nextSeq, event),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (isFirebaseSdkError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export async function performOnlineTokenMove(
  roomCode: string,
  tokenId: string,
  expectedActionSeq: number
): Promise<void> {
  const db = requireFirestore();
  const uid = await requireAuthUid();
  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error('Room not found.');
      const room = snap.data() as OnlineRoomRecord;
      if (room.status !== 'playing' || !room.game) throw new Error('Match is not active.');

      const curr = room.game;
      if (curr.actionSeq !== expectedActionSeq) {
        throw new Error('Move rejected — out of sync turn state.');
      }
      if (curr.turnPhase !== 'SELECT_TOKEN' || typeof curr.currentRoll !== 'number') {
        throw new Error('No active token selection.');
      }
      if (room.seats?.[String(curr.currentPlayerIndex)] !== uid) {
        throw new Error('Not your turn to move.');
      }

      const state = deserializeGameStateFromFirestore(curr, room.playerCount);
      const legalMoves = getLegalMoves(state, state.currentPlayerIndex, curr.currentRoll);
      const selectedMove = legalMoves.find((m) => m.tokenId === tokenId);
      if (!selectedMove) throw new Error('Illegal token move.');

      const stepSeq = computeStepProgressSequence(selectedMove.fromProgress, curr.currentRoll);
      const outcome = applyMoveOutcome(state, tokenId, curr.currentRoll);
      const nextSeq = curr.actionSeq + 1;

      const event: OnlineGameEvent = {
        seq: nextSeq,
        type: outcome.wonGame ? 'victory' : 'move',
        actorUid: uid,
        playerIndex: state.currentPlayerIndex,
        roll: curr.currentRoll,
        tokenId,
        fromProgress: selectedMove.fromProgress,
        toProgress: selectedMove.toProgress,
        stepSeq,
        captureEvents: outcome.captureEvents,
        finishedToken: outcome.finishedToken,
        wonGame: outcome.wonGame,
        earnedExtraTurn: outcome.earnedExtraTurn,
        timestamp: Date.now(),
      };

      tx.update(roomRef, {
        status: outcome.wonGame ? 'finished' : 'playing',
        game: serializeGameStateForFirestore(outcome.nextState, nextSeq, event),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (isFirebaseSdkError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export interface MatchmakingTicket {
  uid: string;
  name: string;
  playerCount: PlayerCount;
  status: 'searching' | 'matched';
  roomCode?: string | null;
  matchedByUid?: string | null;
  createdAtMs: number;
  createdAt?: Timestamp | number | null;
  updatedAt?: Timestamp | number | null;
}

export function startMatchmakingSearch(params: {
  playerName: string;
  playerCount: PlayerCount;
  onQueueCount: (searchingCount: number) => void;
  onMatched: (roomCode: string, uid: string) => void;
  onError: (err: Error) => void;
}): () => void {
  let stopped = false;
  let unsubSelf: (() => void) | null = null;
  let unsubQueue: (() => void) | null = null;
  let myTicketUid: string | null = null;
  let creatingMatch = false;

  void (async () => {
    try {
      const db = requireFirestore();
      const uid = await requireAuthUid();
      if (stopped) return;

      myTicketUid = uid;
      const cleanName = sanitizePlayerName(params.playerName, 'Player');
      const now = Date.now();
      const myTicketRef = doc(db, 'matchmaking', uid);

      try {
        await deleteDoc(myTicketRef).catch(() => {});
        await setDoc(myTicketRef, {
          uid,
          name: cleanName,
          playerCount: params.playerCount,
          status: 'searching',
          roomCode: null,
          matchedByUid: null,
          createdAtMs: now,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if (isFirebaseSdkError(err)) {
          handleFirestoreError(err, OperationType.CREATE, `matchmaking/${uid}`);
        }
        throw err;
      }

      if (stopped) {
        void deleteDoc(myTicketRef).catch(() => {});
        return;
      }

      // 1. Listen to own ticket for immediate matched transition
      unsubSelf = onSnapshot(
        myTicketRef,
        async (snap) => {
          if (stopped || !snap.exists()) return;
          const ticket = snap.data() as MatchmakingTicket;
          if (ticket.status === 'matched' && ticket.roomCode) {
            stopped = true;
            saveOnlineSession({ roomCode: ticket.roomCode, playerName: cleanName });
            await deleteDoc(myTicketRef).catch(() => {});
            params.onMatched(ticket.roomCode, uid);
          }
        },
        (error) => {
          if (!stopped) params.onError(error);
        }
      );

      // 2. Single-field equality query requires zero composite indexes and keeps reads <= 20 searching tickets
      const queueQuery = query(
        collection(db, 'matchmaking'),
        where('status', '==', 'searching'),
        limit(20)
      );

      let lastQueueCount = -1;
      unsubQueue = onSnapshot(
        queueQuery,
        async (snapshot) => {
          if (stopped) return;
          const cutoff = Date.now() - 3 * 60 * 1000;
          const searching = snapshot.docs
            .map((d) => d.data() as MatchmakingTicket)
            .filter(
              (t) =>
                t.status === 'searching' &&
                t.playerCount === params.playerCount &&
                t.createdAtMs >= cutoff
            )
            .sort((a, b) => a.createdAtMs - b.createdAtMs || a.uid.localeCompare(b.uid));

          const nextQueueCount = Math.max(1, searching.length);
          if (nextQueueCount !== lastQueueCount) {
            lastQueueCount = nextQueueCount;
            params.onQueueCount(nextQueueCount);
          }

          // Deterministic leader: oldest searching ticket forms the room inside a single atomic Firestore transaction
          if (
            searching.length >= params.playerCount &&
            searching[0]?.uid === uid &&
            !creatingMatch
          ) {
            creatingMatch = true;
            try {
              const matchedGroup = searching.slice(0, params.playerCount);
              const activeIndices = getActivePlayerIndices(params.playerCount);
              const code = generateRoomCode();
              const matchTime = Date.now();
              const roomRef = doc(db, 'rooms', code);

              await runTransaction(db, async (tx) => {
                // Verify all N tickets are still waiting to prevent double-matching
                const freshTickets: MatchmakingTicket[] = [];
                for (const entry of matchedGroup) {
                  const tRef = doc(db, 'matchmaking', entry.uid);
                  const tSnap = await tx.get(tRef);
                  if (!tSnap.exists()) {
                    throw new Error('QUEUE_CHANGED');
                  }
                  const tData = tSnap.data() as MatchmakingTicket;
                  if (tData.status !== 'searching' || tData.playerCount !== params.playerCount) {
                    throw new Error('QUEUE_CHANGED');
                  }
                  freshTickets.push(tData);
                }

                const existingRoom = await tx.get(roomRef);
                if (existingRoom.exists()) {
                  throw new Error('ROOM_COLLISION');
                }

                const playersMap: Record<string, OnlinePlayerRecord> = {};
                const seatsMap: Record<string, string> = {};
                const playerUids: string[] = [];

                freshTickets.forEach((entry, idx) => {
                  const colorIdx = activeIndices[idx];
                  playerUids.push(entry.uid);
                  playersMap[entry.uid] = {
                    uid: entry.uid,
                    name: sanitizePlayerName(entry.name, `Player ${idx + 1}`),
                    colorIndex: colorIdx,
                    ready: true,
                    connected: true,
                    joinedAt: matchTime + idx,
                    lastSeen: matchTime,
                  };
                  seatsMap[String(colorIdx)] = entry.uid;
                });

                const initialGame = serializeGameStateForFirestore(
                  createInitialGameState(params.playerCount),
                  0,
                  null
                );

                tx.set(roomRef, {
                  code,
                  hostUid: uid,
                  mode: 'random',
                  playerCount: params.playerCount,
                  status: 'playing',
                  playerUids,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                  expiresAt: matchTime + ROOM_TTL_MS,
                  players: playersMap,
                  seats: seatsMap,
                  game: initialGame,
                });

                for (const entry of freshTickets) {
                  tx.update(doc(db, 'matchmaking', entry.uid), {
                    status: 'matched',
                    roomCode: code,
                    matchedByUid: uid,
                    updatedAt: serverTimestamp(),
                  });
                }
              });
            } catch (err) {
              creatingMatch = false;
              const msg = err instanceof Error ? err.message : '';
              if (msg === 'QUEUE_CHANGED' || msg === 'ROOM_COLLISION') {
                return;
              }
              params.onError(
                err instanceof Error ? err : new Error('Failed to finalize random match.')
              );
            }
          }
        },
        (error) => {
          if (!stopped) params.onError(error);
        }
      );
    } catch (err) {
      params.onError(err instanceof Error ? err : new Error('Matchmaking failed.'));
    }
  })();

  return () => {
    stopped = true;
    if (unsubSelf) unsubSelf();
    if (unsubQueue) unsubQueue();
    if (myTicketUid && firestoreDb) {
      void deleteDoc(doc(firestoreDb, 'matchmaking', myTicketUid)).catch(() => {});
    }
  };
}
