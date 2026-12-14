import { CellCoord, GAME_RULES, PLAYERS_CONFIG, PlayerCount, getActivePlayerIndices } from '../config/gameConfig';
import { getCellCoordForProgress, isSafeZoneCell, isSameCell } from './boardPath';

export type TurnPhase = 'IDLE_TO_ROLL' | 'ROLLING' | 'SELECT_TOKEN' | 'MOVING' | 'NO_MOVES' | 'GAME_OVER';

export type TurnReason = 'normal' | 'extra_roll_number' | 'capture_bonus' | 'finish_bonus' | 'no_moves';

export interface Token {
  id: string;
  playerIndex: number;
  slotIndex: number;
  /** -1 = inside own colored 'X' Home, 0..15 = outer CCW ring, 16..23 = inner CW loop, 24 = Center Winner 'X' */
  progress: number;
}

export interface LegalMove {
  tokenId: string;
  fromProgress: number;
  toProgress: number;
  isReleaseFromHome: boolean;
}

export interface GameState {
  activePlayerIndices: number[];
  currentPlayerIndex: number;
  turnPhase: TurnPhase;
  currentRoll: number | null;
  /** Most recent roll value kept visible per player */
  lastRolls: (number | null)[];
  tokens: Token[];
  winnerIndex: number | null;
  turnReason: TurnReason;
  bonusKey: 'cut' | 'goal' | 'roll' | null;
  bonusValue: number | null;
}

export interface CaptureEvent {
  tokenId: string;
  playerIndex: number;
  slotIndex: number;
  cell: CellCoord;
  reason: 'landing' | 'split';
}

export interface MoveOutcome {
  nextState: GameState;
  capturedTokenIds: string[];
  capturedOpponentIds: string[];
  captureEvents: CaptureEvent[];
  finishedToken: boolean;
  wonGame: boolean;
  earnedExtraTurn: boolean;
}

export function createInitialGameState(playerCount: PlayerCount = 4): GameState {
  const activePlayerIndices = getActivePlayerIndices(playerCount);
  const tokens: Token[] = [];
  for (const playerIndex of activePlayerIndices) {
    const player = PLAYERS_CONFIG[playerIndex];
    for (let slot = 0; slot < GAME_RULES.tokensPerPlayer; slot++) {
      tokens.push({
        id: `${player.id}-t${slot}`,
        playerIndex: player.index,
        slotIndex: slot,
        progress: GAME_RULES.homeProgress,
      });
    }
  }

  return {
    activePlayerIndices,
    currentPlayerIndex: activePlayerIndices[0],
    turnPhase: 'IDLE_TO_ROLL',
    currentRoll: null,
    lastRolls: PLAYERS_CONFIG.map(() => null),
    tokens,
    winnerIndex: null,
    turnReason: 'normal',
    bonusKey: null,
    bonusValue: null,
  };
}

export function rollDieValue(): number {
  const values = GAME_RULES.diceValues;
  const weights = GAME_RULES.diceWeights;
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let threshold = Math.random() * totalWeight;

  for (let i = 0; i < values.length; i++) {
    threshold -= weights[i] ?? 0;
    if (threshold < 0) {
      return values[i];
    }
  }
  return values[values.length - 1];
}

export function canReleaseFromHome(roll: number): boolean {
  return GAME_RULES.releaseFromHomeRolls.includes(roll);
}

/**
 * Changa Po dice extra-turn rules:
 * - Rolling 1, 2, or 3: NO extra turn
 * - Rolling 5 or 9: Grants 1 extra turn
 */
export function shouldGrantExtraTurnOnRoll(roll: number): boolean {
  return GAME_RULES.extraTurnRolls.includes(roll);
}

/**
 * Computes destination progress for a single token + roll:
 * - Locked in 'X' Home (-1): Only rolling 1 or 5 releases the token, moving 1 or 5 steps onto the track.
 * - Outer / Inner ring (0..23):
 *   - If fromProgress + roll <= 24: normal advance (or exact win into Center Trophy at 24).
 *   - If fromProgress + roll > 24 (Overshoot inside inner loop 16..23):
 *     wraps clockwise around the 8-cell inner loop: 16 + ((fromProgress - 16 + roll) % 8).
 */
export function computeNextProgress(fromProgress: number, roll: number): number | null {
  if (!GAME_RULES.diceValues.includes(roll)) {
    return null;
  }
  if (fromProgress >= GAME_RULES.goalProgress) {
    return null;
  }
  if (fromProgress === GAME_RULES.homeProgress) {
    return canReleaseFromHome(roll) ? roll : null;
  }
  if (fromProgress < 0) {
    return null;
  }

  const raw = fromProgress + roll;
  if (raw <= GAME_RULES.goalProgress) {
    return raw;
  }

  // Overshoot Loop inside 8-cell inner clockwise ring (16..23)
  if (fromProgress >= GAME_RULES.innerStartProgress) {
    const innerOffset = fromProgress - GAME_RULES.innerStartProgress;
    return GAME_RULES.innerStartProgress + ((innerOffset + roll) % GAME_RULES.innerLoopLength);
  }

  return null;
}

/**
 * Computes exact ordered progress sequence for step-by-step hopping animations,
 * handling release-from-home (-1 -> [1..roll]) and multi-step overshoot inner-loop wraparound.
 */
export function computeStepProgressSequence(fromProgress: number, roll: number): number[] {
  const target = computeNextProgress(fromProgress, roll);
  if (target === null) return [];

  if (fromProgress === GAME_RULES.homeProgress) {
    const steps: number[] = [];
    for (let p = 1; p <= roll; p++) {
      steps.push(p);
    }
    return steps;
  }

  const raw = fromProgress + roll;
  if (raw <= GAME_RULES.goalProgress) {
    const steps: number[] = [];
    for (let p = fromProgress + 1; p <= raw; p++) {
      steps.push(p);
    }
    return steps;
  }

  // Overshoot loop: step clockwise through 16..23 for `roll` steps
  const steps: number[] = [];
  const baseOffset = fromProgress - GAME_RULES.innerStartProgress;
  for (let s = 1; s <= roll; s++) {
    steps.push(GAME_RULES.innerStartProgress + ((baseOffset + s) % GAME_RULES.innerLoopLength));
  }
  return steps;
}

export function getLegalMoves(state: GameState, playerIndex: number, roll: number): LegalMove[] {
  if (!GAME_RULES.diceValues.includes(roll)) {
    return [];
  }

  const moves: LegalMove[] = [];
  for (const token of state.tokens) {
    if (token.playerIndex !== playerIndex) continue;
    const toProgress = computeNextProgress(token.progress, roll);
    if (toProgress === null) continue;

    moves.push({
      tokenId: token.id,
      fromProgress: token.progress,
      toProgress,
      isReleaseFromHome: token.progress === GAME_RULES.homeProgress,
    });
  }
  return moves;
}

export function getNextPlayerIndex(
  currentPlayerIndex: number,
  activePlayerIndices: readonly number[] = [0, 1, 2, 3]
): number {
  const idx = activePlayerIndices.indexOf(currentPlayerIndex);
  if (idx === -1) return activePlayerIndices[0] ?? 0;
  return activePlayerIndices[(idx + 1) % activePlayerIndices.length];
}

export function applyMoveOutcome(state: GameState, tokenId: string, roll: number): MoveOutcome {
  const movingToken = state.tokens.find((t) => t.id === tokenId);
  if (!movingToken || movingToken.playerIndex !== state.currentPlayerIndex) {
    return {
      nextState: state,
      capturedTokenIds: [],
      capturedOpponentIds: [],
      captureEvents: [],
      finishedToken: false,
      wonGame: false,
      earnedExtraTurn: false,
    };
  }

  const toProgress = computeNextProgress(movingToken.progress, roll);
  if (toProgress === null) {
    return {
      nextState: state,
      capturedTokenIds: [],
      capturedOpponentIds: [],
      captureEvents: [],
      finishedToken: false,
      wonGame: false,
      earnedExtraTurn: false,
    };
  }

  const fromCoord =
    movingToken.progress >= 0
      ? getCellCoordForProgress(movingToken.playerIndex, movingToken.progress)
      : null;
  const targetCoord = getCellCoordForProgress(movingToken.playerIndex, toProgress);
  const finishedToken = toProgress === GAME_RULES.goalProgress;

  const captureEvents: CaptureEvent[] = [];
  const capturedIdSet = new Set<string>();
  const capturedOpponentIds: string[] = [];

  // 1. Landing Capture on targetCoord:
  // Blocked on Center Trophy and all 8 Safe Zones ('X' and '◎').
  // On normal squares, 2+ stacked opponent tokens form a Safe Pair (Jodi) and CANNOT be captured.
  if (targetCoord && !finishedToken && !isSafeZoneCell(targetCoord)) {
    const opponentsByPlayer = new Map<number, Token[]>();
    for (const candidate of state.tokens) {
      if (candidate.playerIndex === movingToken.playerIndex) continue;
      if (candidate.progress < 0 || candidate.progress >= GAME_RULES.goalProgress) continue;

      const candidateCoord = getCellCoordForProgress(candidate.playerIndex, candidate.progress);
      if (candidateCoord && isSameCell(candidateCoord, targetCoord)) {
        const group = opponentsByPlayer.get(candidate.playerIndex);
        if (group) group.push(candidate);
        else opponentsByPlayer.set(candidate.playerIndex, [candidate]);
      }
    }

    for (const [, oppTokens] of opponentsByPlayer) {
      if (oppTokens.length === 1) {
        const victim = oppTokens[0];
        capturedIdSet.add(victim.id);
        capturedOpponentIds.push(victim.id);
        captureEvents.push({
          tokenId: victim.id,
          playerIndex: victim.playerIndex,
          slotIndex: victim.slotIndex,
          cell: targetCoord,
          reason: 'landing',
        });
      }
      // If oppTokens.length >= 2, they form a Safe Pair (Jodi) and peacefully coexist!
    }
  }

  // 2. Delayed Capture on Split at fromCoord:
  // If moving player splits a pair on a normal square where opponent token(s) are coexisting,
  // leaving only 1 of moving player's tokens behind, that remaining single token is immediately captured!
  if (
    fromCoord &&
    !isSafeZoneCell(fromCoord) &&
    (!targetCoord || !isSameCell(fromCoord, targetCoord))
  ) {
    const remainingOwnOnFrom: Token[] = [];
    const opponentsOnFrom: Token[] = [];

    for (const candidate of state.tokens) {
      if (candidate.id === movingToken.id) continue;
      if (capturedIdSet.has(candidate.id)) continue;
      if (candidate.progress < 0 || candidate.progress >= GAME_RULES.goalProgress) continue;

      const candidateCoord = getCellCoordForProgress(candidate.playerIndex, candidate.progress);
      if (!candidateCoord || !isSameCell(candidateCoord, fromCoord)) continue;

      if (candidate.playerIndex === movingToken.playerIndex) {
        remainingOwnOnFrom.push(candidate);
      } else {
        opponentsOnFrom.push(candidate);
      }
    }

    if (remainingOwnOnFrom.length === 1 && opponentsOnFrom.length > 0) {
      const exposedOwn = remainingOwnOnFrom[0];
      capturedIdSet.add(exposedOwn.id);
      captureEvents.push({
        tokenId: exposedOwn.id,
        playerIndex: exposedOwn.playerIndex,
        slotIndex: exposedOwn.slotIndex,
        cell: fromCoord,
        reason: 'split',
      });
    }
  }

  const capturedTokenIds = captureEvents.map((e) => e.tokenId);

  const updatedTokens = state.tokens.map((t) => {
    if (t.id === movingToken.id) {
      return { ...t, progress: toProgress };
    }
    if (capturedIdSet.has(t.id)) {
      return { ...t, progress: GAME_RULES.homeProgress };
    }
    return t;
  });

  const playerTokens = updatedTokens.filter((t) => t.playerIndex === movingToken.playerIndex);
  const wonGame = playerTokens.every((t) => t.progress === GAME_RULES.goalProgress);

  if (wonGame) {
    return {
      nextState: {
        ...state,
        tokens: updatedTokens,
        turnPhase: 'GAME_OVER',
        winnerIndex: movingToken.playerIndex,
        currentRoll: null,
        bonusKey: null,
        bonusValue: null,
      },
      capturedTokenIds,
      capturedOpponentIds,
      captureEvents,
      finishedToken,
      wonGame: true,
      earnedExtraTurn: false,
    };
  }

  const rollExtra = shouldGrantExtraTurnOnRoll(roll);
  // Only capturing an opponent token earns a Capture Bonus turn (not losing own token on split)
  const captureExtra = GAME_RULES.bonusTurnOnCapture && capturedOpponentIds.length > 0;
  const finishExtra = GAME_RULES.bonusTurnOnFinish && finishedToken;
  const earnedExtraTurn = rollExtra || captureExtra || finishExtra;

  let turnReason: TurnReason = 'normal';
  let bonusKey: 'cut' | 'goal' | 'roll' | null = null;
  let bonusValue: number | null = null;

  if (captureExtra) {
    turnReason = 'capture_bonus';
    bonusKey = 'cut';
  } else if (finishExtra) {
    turnReason = 'finish_bonus';
    bonusKey = 'goal';
  } else if (rollExtra) {
    turnReason = 'extra_roll_number';
    bonusKey = 'roll';
    bonusValue = roll;
  }

  const nextPlayerIndex = earnedExtraTurn
    ? state.currentPlayerIndex
    : getNextPlayerIndex(state.currentPlayerIndex, state.activePlayerIndices);

  return {
    nextState: {
      ...state,
      tokens: updatedTokens,
      currentPlayerIndex: nextPlayerIndex,
      turnPhase: 'IDLE_TO_ROLL',
      currentRoll: null,
      turnReason,
      bonusKey,
      bonusValue,
    },
    capturedTokenIds,
    capturedOpponentIds,
    captureEvents,
    finishedToken,
    wonGame: false,
    earnedExtraTurn,
  };
}

export function resolveNoMovesTurn(state: GameState, roll: number): GameState {
  const rollExtra = shouldGrantExtraTurnOnRoll(roll);
  const nextPlayerIndex = rollExtra
    ? state.currentPlayerIndex
    : getNextPlayerIndex(state.currentPlayerIndex, state.activePlayerIndices);

  return {
    ...state,
    currentPlayerIndex: nextPlayerIndex,
    turnPhase: 'IDLE_TO_ROLL',
    currentRoll: null,
    turnReason: rollExtra ? 'extra_roll_number' : 'no_moves',
    bonusKey: rollExtra ? 'roll' : null,
    bonusValue: rollExtra ? roll : null,
  };
}
