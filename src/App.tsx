import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Menu, RotateCcw, Users, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { ChangaPoMiniLogo } from './components/AnimalArtwork';
import { CornerPlayerHud } from './components/CornerPlayerHud';
import { IntroScreen } from './components/IntroScreen';
import type { OnlineLobbyTab } from './components/OnlineLobbyModal';
import {
  ActiveBoardCaptureAnimation,
  ActiveBoardMoveAnimation,
  BoardPoint,
  RoyalBoard,
  getBoardCellCenter,
  getBoardHomeSocketPoint,
} from './components/RoyalBoard';
import {
  GAME_RULES,
  LanguageCode,
  PLAYERS_CONFIG,
  PlayerCount,
  TIMING_CONFIG,
} from './config/gameConfig';
import { getCellCoordForProgress } from './engine/boardPath';
import {
  GameState,
  applyMoveOutcome,
  computeStepProgressSequence,
  createInitialGameState,
  getLegalMoves,
  resolveNoMovesTurn,
  rollDieValue,
  shouldGrantExtraTurnOnRoll,
} from './engine/gameEngine';
import type { OnlineGameEvent, OnlineRoomRecord } from './services/multiplayerService';
import { isValidRoomCodeFormat, loadOnlineSession, saveOnlineSession } from './utils/onlineSession';
import { soundFX } from './utils/sound';

const OpenScreen = lazy(() =>
  import('./components/OpenScreen').then((m) => ({ default: m.OpenScreen }))
);
const OnlineLobbyModal = lazy(() =>
  import('./components/OnlineLobbyModal').then((m) => ({ default: m.OnlineLobbyModal }))
);
const PauseOverlay = lazy(() =>
  import('./components/PauseOverlay').then((m) => ({ default: m.PauseOverlay }))
);
const VictoryOverlay = lazy(() =>
  import('./components/VictoryOverlay').then((m) => ({ default: m.VictoryOverlay }))
);

let firebaseModPromise: Promise<typeof import('./firebase')> | null = null;
function loadFirebaseModule() {
  if (!firebaseModPromise) {
    firebaseModPromise = import('./firebase');
  }
  return firebaseModPromise;
}

let multiplayerModPromise: Promise<typeof import('./services/multiplayerService')> | null = null;
function loadMultiplayerService() {
  if (!multiplayerModPromise) {
    multiplayerModPromise = import('./services/multiplayerService');
  }
  return multiplayerModPromise;
}

const CAPTURE_HIGHLIGHT_MS = 200;

function getStepDurationMs(totalSteps: number): number {
  if (totalSteps >= 9) return 115;
  if (totalSteps >= 5) return 130;
  return TIMING_CONFIG.stepMoveMs;
}

function buildMoveWaypoints(
  playerIndex: number,
  tokenId: string,
  fromProgress: number,
  roll: number,
  overrideStepSeq?: number[]
): { waypoints: BoardPoint[]; isHomeRelease: boolean } {
  const slotMatch = tokenId.match(/-t(\d+)$/);
  const slotIndex = slotMatch ? Number(slotMatch[1]) : 0;
  const waypoints: BoardPoint[] = [];
  const isHomeRelease = fromProgress === GAME_RULES.homeProgress;

  if (isHomeRelease) {
    waypoints.push(getBoardHomeSocketPoint(playerIndex, slotIndex));
  } else {
    const startCoord = getCellCoordForProgress(playerIndex, fromProgress);
    if (startCoord) {
      waypoints.push(getBoardCellCenter(startCoord.row, startCoord.col));
    }
  }

  let stepSeq = overrideStepSeq?.length
    ? overrideStepSeq
    : computeStepProgressSequence(fromProgress, roll);
  if (isHomeRelease && stepSeq.length < roll) {
    stepSeq = Array.from({ length: roll }, (_, i) => i + 1);
  }

  for (const stepProgress of stepSeq) {
    const coord = getCellCoordForProgress(playerIndex, stepProgress);
    if (coord) {
      waypoints.push(getBoardCellCenter(coord.row, coord.col));
    }
  }

  return { waypoints, isHomeRelease };
}

function triggerCaptureHaptic(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([45, 30, 80]);
    } catch {
      // Ignore unsupported vibrate errors
    }
  }
}

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [showSetupModal, setShowSetupModal] = useState(true);
  const [playerCount, setPlayerCount] = useState<PlayerCount>(4);
  const [lang, setLang] = useState<LanguageCode>('en');
  const [playerNames, setPlayerNames] = useState<string[]>(['', '', '', '']);
  const [gameState, setGameState] = useState<GameState>(() => createInitialGameState(4));
  const [rollingRoll, setRollingRoll] = useState<number | null>(null);
  const [isRollReveal, setIsRollReveal] = useState(false);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => soundFX.getSettings().soundEnabled);
  const [volume, setVolume] = useState(() => soundFX.getSettings().volume);

  const [moveAnim, setMoveAnim] = useState<ActiveBoardMoveAnimation | null>(null);
  const [captureAnims, setCaptureAnims] = useState<ActiveBoardCaptureAnimation[]>([]);

  // Online Multiplayer State (Guest Mode restored by default — no login wall)
  const [playMode, setPlayMode] = useState<'offline' | 'online'>('offline');
  const [onlineModalTab, setOnlineModalTab] = useState<OnlineLobbyTab | null>(null);
  const [inviteJoinCode, setInviteJoinCode] = useState<string>('');
  const [onlinePlayerName, setOnlinePlayerName] = useState<string>(
    () => loadOnlineSession()?.playerName || ''
  );
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<OnlineRoomRecord | null>(null);
  const [myOnlineUid, setMyOnlineUid] = useState<string | null>(null);
  const [isRtdbConnected, setIsRtdbConnected] = useState(true);
  const [onlineNotice, setOnlineNotice] = useState<string | null>(null);
  const [onlineRenderState, setOnlineRenderState] = useState<GameState>(() =>
    createInitialGameState(4)
  );

  const actionLockRef = useRef(false);
  const animSeqRef = useRef(1);
  const timersRef = useRef<Set<number>>(new Set());
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const onlineRenderStateRef = useRef(onlineRenderState);
  onlineRenderStateRef.current = onlineRenderState;
  const activeRoomRef = useRef(activeRoom);
  activeRoomRef.current = activeRoom;
  const lastProcessedSeqRef = useRef<number>(-1);
  const isMenuOpenRef = useRef(isMenuOpen);
  isMenuOpenRef.current = isMenuOpen;

  const scheduleTimer = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, delayMs);
    timersRef.current.add(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
      soundFX.stopBgmLoop();
    };
  }, [clearAllTimers]);

  const showCaptureCelebration = useCallback((_victimPlayerIndex: number) => {
    triggerCaptureHaptic();
  }, []);

  // Preload OpenScreen quietly while Intro plays, plus handle ?room=XXXXXX deep links & session reconnect
  useEffect(() => {
    const preloadSetupTimer = window.setTimeout(() => {
      void import('./components/OpenScreen');
    }, 650);

    const params = new URLSearchParams(window.location.search);
    const roomParam = (params.get('room') || '').trim().toUpperCase();
    if (roomParam && isValidRoomCodeFormat(roomParam)) {
      void loadFirebaseModule().then((fb) => fb.signInAsGuestInBackground());
      setInviteJoinCode(roomParam);
      setShowSetupModal(false);
      setOnlineModalTab('friends');
      return () => window.clearTimeout(preloadSetupTimer);
    }

    const saved = loadOnlineSession();
    if (!saved) {
      const authWarmTimer = window.setTimeout(() => {
        void loadFirebaseModule().then((fb) => fb.signInAsGuestInBackground());
      }, 1400);
      return () => {
        window.clearTimeout(preloadSetupTimer);
        window.clearTimeout(authWarmTimer);
      };
    }

    let cancelled = false;
    void loadMultiplayerService()
      .then((mp) => {
        void loadFirebaseModule().then((fb) => fb.signInAsGuestInBackground());
        return mp.joinRoom({
          roomCode: saved.roomCode,
          playerName: saved.playerName || 'Player',
        });
      })
      .then((res) => {
        if (cancelled) return;
        if (res.reconnected) {
          lastProcessedSeqRef.current = -1;
          setShowSetupModal(false);
          setActiveRoomCode(res.roomCode);
          setMyOnlineUid(res.uid);
          setPlayMode('online');
          setOnlinePlayerName(saved.playerName);
        } else {
          saveOnlineSession(null);
        }
      })
      .catch(() => {
        if (!cancelled) saveOnlineSession(null);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(preloadSetupTimer);
    };
  }, []);

  const showTimedNotice = useCallback(
    (msg: string) => {
      setOnlineNotice(msg);
      scheduleTimer(() => {
        setOnlineNotice((curr) => (curr === msg ? null : curr));
      }, 3200);
    },
    [scheduleTimer]
  );

  // Optimized dice roll: zero mid-roll React state ticks; CSS 3D cube tumbles at 60fps then snaps cleanly
  const playAnimatedDiceSequence = useCallback(
    (finalRoll: number, onSettled: () => void) => {
      setIsRollReveal(false);
      setRollingRoll(finalRoll);
      soundFX.playDiceRoll();

      const tumbleMs = 460;
      const revealHoldMs = 190;

      scheduleTimer(() => {
        setIsRollReveal(true);
        soundFX.playDiceLand(shouldGrantExtraTurnOnRoll(finalRoll));
      }, tumbleMs);

      scheduleTimer(() => {
        setRollingRoll(null);
        setIsRollReveal(false);
        onSettled();
      }, tumbleMs + revealHoldMs);
    },
    [scheduleTimer]
  );

  // Subscribe to Cloud Firestore room + lightweight presence
  useEffect(() => {
    if (!activeRoomCode || !myOnlineUid) return;

    let disposed = false;
    let unsubPresence: (() => void) | null = null;
    let unsubRoom: (() => void) | null = null;

    void loadMultiplayerService().then((mp) => {
      if (disposed) return;

      unsubPresence = mp.attachRoomPresence(activeRoomCode, myOnlineUid, (conn) => {
        setIsRtdbConnected(conn);
      });

      unsubRoom = mp.subscribeToRoom(
        activeRoomCode,
        (room) => {
          if (!room) {
            clearAllTimers();
            actionLockRef.current = false;
            setActiveRoom(null);
            setActiveRoomCode(null);
            setPlayMode('offline');
            saveOnlineSession(null);
            showTimedNotice('Room was closed.');
            return;
          }

          setActiveRoom(room);

          if (room.status === 'waiting') {
            lastProcessedSeqRef.current = -1;
            setOnlineRenderState(createInitialGameState(room.playerCount));
            return;
          }

          if (!room.game) return;

          setOnlineModalTab(null);
          setShowSetupModal(false);

          const seq = room.game.actionSeq ?? 0;

          if (lastProcessedSeqRef.current !== -1 && seq <= lastProcessedSeqRef.current) {
            return;
          }

          const synced = mp.deserializeGameStateFromFirestore(room.game, room.playerCount);

          if (lastProcessedSeqRef.current === -1) {
            lastProcessedSeqRef.current = seq;
            clearAllTimers();
            actionLockRef.current = false;
            setRollingRoll(null);
            setIsRollReveal(false);
            setMoveAnim(null);
            setCaptureAnims([]);
            setOnlineRenderState(synced);

            if (
              synced.turnPhase === 'NO_MOVES' &&
              room.game.lastEvent?.actorUid === myOnlineUid
            ) {
              scheduleTimer(() => {
                void mp.commitOnlineNoMovesAdvance(room.code, seq);
              }, TIMING_CONFIG.noMovePauseMs);
            }
            return;
          }

          lastProcessedSeqRef.current = seq;
          const ev: OnlineGameEvent | null = room.game.lastEvent;

          if (!ev) {
            setOnlineRenderState(synced);
            actionLockRef.current = false;
            return;
          }

          if (ev.type === 'roll') {
            clearAllTimers();
            actionLockRef.current = true;
            setOnlineRenderState((prev) => ({
              ...prev,
              currentPlayerIndex: ev.playerIndex,
              turnPhase: 'ROLLING',
              bonusKey: null,
              bonusValue: null,
            }));

            playAnimatedDiceSequence(ev.roll, () => {
              setOnlineRenderState(synced);
              if (ev.hasLegalMoves === false && ev.actorUid === myOnlineUid) {
                scheduleTimer(() => {
                  void mp.commitOnlineNoMovesAdvance(room.code, seq).finally(() => {
                    actionLockRef.current = false;
                  });
                }, TIMING_CONFIG.noMovePauseMs);
              } else {
                actionLockRef.current = false;
              }
            });
            return;
          }

          if (ev.type === 'move' || ev.type === 'victory') {
            clearAllTimers();
            setRollingRoll(null);
            setIsRollReveal(false);
            actionLockRef.current = true;
            const tokenId = ev.tokenId || '';
            const fromProgress =
              typeof ev.fromProgress === 'number'
                ? ev.fromProgress
                : GAME_RULES.homeProgress;

            const { waypoints, isHomeRelease } = buildMoveWaypoints(
              ev.playerIndex,
              tokenId,
              fromProgress,
              ev.roll,
              ev.stepSeq
            );
            const totalSteps = Math.max(1, waypoints.length - 1);
            const stepDurationMs = getStepDurationMs(totalSteps);
            const totalMoveMs = totalSteps * stepDurationMs;
            const stepSoundOffsetMs = Math.round(stepDurationMs * 0.14);
            const moveAnimId = animSeqRef.current++;

            setMoveAnim({
              id: moveAnimId,
              tokenId,
              playerIndex: ev.playerIndex,
              waypoints,
              startTime: performance.now(),
              stepDurationMs,
              isHomeRelease,
              isGoalFinish: ev.toProgress === GAME_RULES.goalProgress,
            });

            const prevTurnPlayer = onlineRenderStateRef.current.currentPlayerIndex;
            setOnlineRenderState((prev) => ({
              ...prev,
              turnPhase: 'MOVING',
            }));

            for (let s = 0; s < totalSteps; s++) {
              scheduleTimer(() => {
                soundFX.playStep();
              }, s * stepDurationMs + stepSoundOffsetMs);
            }

            scheduleTimer(() => {
              setMoveAnim(null);

              if (ev.wonGame || ev.type === 'victory') {
                soundFX.playVictory();
                setOnlineRenderState(synced);
                actionLockRef.current = false;
                return;
              }

              if (ev.captureEvents && ev.captureEvents.length > 0) {
                soundFX.playCapture();
                showCaptureCelebration(ev.captureEvents[0].playerIndex);
                const capList: ActiveBoardCaptureAnimation[] = ev.captureEvents.map((cap) => ({
                  id: animSeqRef.current++,
                  tokenId: cap.tokenId,
                  playerIndex: cap.playerIndex,
                  from: getBoardCellCenter(cap.cell.row, cap.cell.col),
                  to: getBoardHomeSocketPoint(cap.playerIndex, cap.slotIndex),
                  startTime: performance.now(),
                  highlightMs: CAPTURE_HIGHLIGHT_MS,
                  durationMs: TIMING_CONFIG.captureReturnMs,
                }));

                setCaptureAnims(capList);
                setOnlineRenderState(synced);

                scheduleTimer(() => {
                  setCaptureAnims([]);
                  soundFX.playExtraTurn();
                  actionLockRef.current = false;
                }, CAPTURE_HIGHLIGHT_MS + TIMING_CONFIG.captureReturnMs);
              } else {
                if (ev.finishedToken) {
                  soundFX.playFinish();
                } else {
                  soundFX.playTokenLand();
                }
                if (synced.currentPlayerIndex !== prevTurnPlayer) {
                  soundFX.playTurnChange();
                } else if (ev.earnedExtraTurn && !shouldGrantExtraTurnOnRoll(ev.roll)) {
                  soundFX.playExtraTurn();
                }
                setOnlineRenderState(synced);
                actionLockRef.current = false;
              }
            }, totalMoveMs + 20);
            return;
          }

          if (ev.type === 'no_moves') {
            if (synced.currentPlayerIndex !== onlineRenderStateRef.current.currentPlayerIndex) {
              soundFX.playTurnChange();
            }
            setOnlineRenderState(synced);
            actionLockRef.current = false;
          }
        },
        (err) => {
          showTimedNotice(err.message || 'Realtime sync interrupted.');
        }
      );
    });

    return () => {
      disposed = true;
      unsubPresence?.();
      unsubRoom?.();
    };
  }, [
    activeRoomCode,
    clearAllTimers,
    myOnlineUid,
    playAnimatedDiceSequence,
    scheduleTimer,
    showCaptureCelebration,
    showTimedNotice,
  ]);

  const effectiveGameState = playMode === 'online' ? onlineRenderState : gameState;

  const onlineSeatIndex = useMemo(() => {
    if (playMode !== 'online' || !activeRoom || !myOnlineUid) return null;
    const seats = activeRoom.seats || {};
    for (const [seatStr, seatUid] of Object.entries(seats)) {
      if (seatUid === myOnlineUid) return Number(seatStr);
    }
    return null;
  }, [activeRoom, myOnlineUid, playMode]);

  const activeTurnPlayerDisconnected = useMemo(() => {
    if (playMode !== 'online' || !activeRoom || activeRoom.status !== 'playing') return false;
    const seatUid = activeRoom.seats?.[String(effectiveGameState.currentPlayerIndex)];
    if (!seatUid) return false;
    const occupant = activeRoom.players?.[seatUid];
    return Boolean(occupant && !occupant.connected);
  }, [activeRoom, effectiveGameState.currentPlayerIndex, playMode]);

  const activeTurnPlayerName = useMemo(() => {
    const idx = effectiveGameState.currentPlayerIndex;
    if (playMode === 'online' && activeRoom) {
      const seatUid = activeRoom.seats?.[String(idx)];
      const occupant = seatUid ? activeRoom.players?.[seatUid] : undefined;
      if (occupant?.name) return occupant.name;
    }
    const localName = playerNames[idx]?.trim();
    return localName || PLAYERS_CONFIG[idx].labelEn;
  }, [activeRoom, effectiveGameState.currentPlayerIndex, playMode, playerNames]);

  const effectivePlayerNames = useMemo(() => {
    if (playMode !== 'online' || !activeRoom) return playerNames;
    return PLAYERS_CONFIG.map((cfg) => {
      const seatUid = activeRoom.seats?.[String(cfg.index)];
      const occupant = seatUid ? activeRoom.players?.[seatUid] : undefined;
      return occupant?.name || '';
    });
  }, [activeRoom, playMode, playerNames]);

  const isLocalTurnAllowed = useMemo(() => {
    if (playMode === 'offline') return true;
    if (!activeRoom || activeRoom.status !== 'playing') return false;
    if (!isRtdbConnected || activeTurnPlayerDisconnected) return false;
    return onlineSeatIndex === effectiveGameState.currentPlayerIndex;
  }, [
    activeRoom,
    activeTurnPlayerDisconnected,
    effectiveGameState.currentPlayerIndex,
    isRtdbConnected,
    onlineSeatIndex,
    playMode,
  ]);

  const legalMoves = useMemo(() => {
    if (
      effectiveGameState.turnPhase !== 'SELECT_TOKEN' ||
      effectiveGameState.currentRoll === null
    ) {
      return [];
    }
    if (playMode === 'online' && !isLocalTurnAllowed) {
      return [];
    }
    return getLegalMoves(
      effectiveGameState,
      effectiveGameState.currentPlayerIndex,
      effectiveGameState.currentRoll
    );
  }, [effectiveGameState, isLocalTurnAllowed, playMode]);

  const handleChangePlayerName = useCallback((index: number, name: string) => {
    setPlayerNames((prev) => prev.map((n, i) => (i === index ? name : n)));
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundFX.setSoundEnabled(next);
      if (next) soundFX.playButtonClick();
      return next;
    });
  }, []);

  const handleChangeVolume = useCallback((vol: number) => {
    soundFX.setVolume(vol);
    setVolume(vol);
  }, []);

  const handleCloseSetupModal = useCallback(() => {
    soundFX.playButtonClick();
    setShowSetupModal(false);
  }, []);

  const handleChangePlayerCount = useCallback(
    (nextCount: PlayerCount) => {
      soundFX.playButtonClick();
      setPlayerCount(nextCount);
      if (nextCount !== gameStateRef.current.activePlayerIndices.length) {
        clearAllTimers();
        actionLockRef.current = false;
        setRollingRoll(null);
        setIsRollReveal(false);
        setMoveAnim(null);
        setCaptureAnims([]);
        setGameState(createInitialGameState(nextCount));
      }
    },
    [clearAllTimers]
  );

  const handleRestartGame = useCallback(() => {
    soundFX.playButtonClick();
    clearAllTimers();
    actionLockRef.current = false;
    setIsMenuOpen(false);
    setRollingRoll(null);
    setIsRollReveal(false);
    setMoveAnim(null);
    setCaptureAnims([]);
    setGameState(createInitialGameState(playerCount));
  }, [clearAllTimers, playerCount]);

  const handleLeaveOnlineRoom = useCallback(
    async (reopenLobbyTab?: OnlineLobbyTab | null) => {
      soundFX.playButtonClick();
      const code = activeRoomCode;
      clearAllTimers();
      actionLockRef.current = false;
      lastProcessedSeqRef.current = -1;
      setIsMenuOpen(false);
      setRollingRoll(null);
      setIsRollReveal(false);
      setMoveAnim(null);
      setCaptureAnims([]);
      setActiveRoom(null);
      setActiveRoomCode(null);
      setPlayMode('offline');
      setOnlineModalTab(reopenLobbyTab ?? null);
      if (code) {
        const mp = await loadMultiplayerService();
        await mp.leaveRoom(code).catch(() => {});
      } else {
        saveOnlineSession(null);
      }
    },
    [activeRoomCode, clearAllTimers]
  );

  const handleRollDice = useCallback(
    (playerIndex: number) => {
      if (isMenuOpenRef.current || actionLockRef.current) return;

      if (playMode === 'online') {
        const room = activeRoomRef.current;
        const currOnline = onlineRenderStateRef.current;
        if (!room || room.status !== 'playing') return;
        if (!isRtdbConnected || activeTurnPlayerDisconnected) return;
        if (onlineSeatIndex !== playerIndex || currOnline.currentPlayerIndex !== playerIndex) return;
        if (currOnline.turnPhase !== 'IDLE_TO_ROLL') return;

        actionLockRef.current = true;
        void loadMultiplayerService()
          .then((mp) => mp.performOnlineDiceRoll(room.code))
          .catch((err) => {
            actionLockRef.current = false;
            showTimedNotice(err instanceof Error ? err.message : 'Unable to roll dice online.');
          });
        return;
      }

      const current = gameStateRef.current;
      if (current.turnPhase !== 'IDLE_TO_ROLL') return;
      if (current.currentPlayerIndex !== playerIndex) return;

      actionLockRef.current = true;
      const finalRoll = rollDieValue();

      setGameState((prev) => ({
        ...prev,
        turnPhase: 'ROLLING',
        bonusKey: null,
        bonusValue: null,
      }));

      playAnimatedDiceSequence(finalRoll, () => {
        const latest = gameStateRef.current;
        const moves = getLegalMoves(latest, playerIndex, finalRoll);
        const nextLastRolls = [...latest.lastRolls];
        nextLastRolls[playerIndex] = finalRoll;

        if (moves.length > 0) {
          setGameState((prev) => ({
            ...prev,
            turnPhase: 'SELECT_TOKEN',
            currentRoll: finalRoll,
            lastRolls: nextLastRolls,
          }));
          actionLockRef.current = false;
        } else {
          setGameState((prev) => ({
            ...prev,
            turnPhase: 'NO_MOVES',
            currentRoll: finalRoll,
            lastRolls: nextLastRolls,
          }));

          scheduleTimer(() => {
            setGameState((prev) => {
              const nextState = resolveNoMovesTurn(prev, finalRoll);
              if (nextState.currentPlayerIndex !== prev.currentPlayerIndex) {
                soundFX.playTurnChange();
              }
              return nextState;
            });
            actionLockRef.current = false;
          }, TIMING_CONFIG.noMovePauseMs);
        }
      });
    },
    [
      activeTurnPlayerDisconnected,
      isRtdbConnected,
      onlineSeatIndex,
      playAnimatedDiceSequence,
      playMode,
      scheduleTimer,
      showTimedNotice,
    ]
  );

  const handleSelectToken = useCallback(
    (tokenId: string) => {
      if (isMenuOpenRef.current || actionLockRef.current) return;

      if (playMode === 'online') {
        const room = activeRoomRef.current;
        const currOnline = onlineRenderStateRef.current;
        if (!room || room.status !== 'playing' || !room.game) return;
        if (!isRtdbConnected || activeTurnPlayerDisconnected) return;
        if (onlineSeatIndex !== currOnline.currentPlayerIndex) return;
        if (currOnline.turnPhase !== 'SELECT_TOKEN' || currOnline.currentRoll === null) return;

        const moves = getLegalMoves(currOnline, currOnline.currentPlayerIndex, currOnline.currentRoll);
        if (!moves.some((m) => m.tokenId === tokenId)) return;

        const expectedActionSeq = room.game.actionSeq;
        actionLockRef.current = true;
        void loadMultiplayerService()
          .then((mp) => mp.performOnlineTokenMove(room.code, tokenId, expectedActionSeq))
          .catch((err) => {
            actionLockRef.current = false;
            showTimedNotice(err instanceof Error ? err.message : 'Unable to commit move online.');
          });
        return;
      }

      const current = gameStateRef.current;
      if (current.turnPhase !== 'SELECT_TOKEN' || current.currentRoll === null) return;

      const roll = current.currentRoll;
      const moves = getLegalMoves(current, current.currentPlayerIndex, roll);
      const selectedMove = moves.find((m) => m.tokenId === tokenId);
      if (!selectedMove) return;

      const token = current.tokens.find((t) => t.id === tokenId);
      if (!token) return;

      actionLockRef.current = true;
      const preMoveSnapshot = current;

      const { waypoints, isHomeRelease } = buildMoveWaypoints(
        token.playerIndex,
        tokenId,
        selectedMove.fromProgress,
        roll
      );

      const totalSteps = Math.max(1, waypoints.length - 1);
      const stepDurationMs = getStepDurationMs(totalSteps);
      const totalMoveMs = totalSteps * stepDurationMs;
      const stepSoundOffsetMs = Math.round(stepDurationMs * 0.14);
      const moveAnimId = animSeqRef.current++;

      setMoveAnim({
        id: moveAnimId,
        tokenId,
        playerIndex: token.playerIndex,
        waypoints,
        startTime: performance.now(),
        stepDurationMs,
        isHomeRelease,
        isGoalFinish: selectedMove.toProgress === GAME_RULES.goalProgress,
      });

      setGameState((prev) => ({
        ...prev,
        turnPhase: 'MOVING',
      }));

      for (let s = 0; s < totalSteps; s++) {
        scheduleTimer(() => {
          soundFX.playStep();
        }, s * stepDurationMs + stepSoundOffsetMs);
      }

      scheduleTimer(() => {
        setMoveAnim(null);
        const outcome = applyMoveOutcome(preMoveSnapshot, tokenId, roll);

        if (outcome.wonGame) {
          soundFX.playVictory();
          setGameState(outcome.nextState);
          actionLockRef.current = false;
          return;
        }

        if (outcome.captureEvents.length > 0) {
          soundFX.playCapture();
          showCaptureCelebration(outcome.captureEvents[0].playerIndex);

          const capList: ActiveBoardCaptureAnimation[] = outcome.captureEvents.map((ev) => ({
            id: animSeqRef.current++,
            tokenId: ev.tokenId,
            playerIndex: ev.playerIndex,
            from: getBoardCellCenter(ev.cell.row, ev.cell.col),
            to: getBoardHomeSocketPoint(ev.playerIndex, ev.slotIndex),
            startTime: performance.now(),
            highlightMs: CAPTURE_HIGHLIGHT_MS,
            durationMs: TIMING_CONFIG.captureReturnMs,
          }));

          setCaptureAnims(capList);
          setGameState(outcome.nextState);

          scheduleTimer(() => {
            setCaptureAnims([]);
            if (outcome.capturedOpponentIds.length > 0) {
              soundFX.playExtraTurn();
            } else if (outcome.nextState.currentPlayerIndex !== preMoveSnapshot.currentPlayerIndex) {
              soundFX.playTurnChange();
            } else if (outcome.earnedExtraTurn && !shouldGrantExtraTurnOnRoll(roll)) {
              soundFX.playExtraTurn();
            }
            actionLockRef.current = false;
          }, CAPTURE_HIGHLIGHT_MS + TIMING_CONFIG.captureReturnMs);
        } else {
          if (outcome.finishedToken) {
            soundFX.playFinish();
          } else {
            soundFX.playTokenLand();
          }

          if (outcome.nextState.currentPlayerIndex !== preMoveSnapshot.currentPlayerIndex) {
            soundFX.playTurnChange();
          } else if (outcome.earnedExtraTurn && !shouldGrantExtraTurnOnRoll(roll)) {
            soundFX.playExtraTurn();
          }

          setGameState(outcome.nextState);
          actionLockRef.current = false;
        }
      }, totalMoveMs + 20);
    },
    [
      activeTurnPlayerDisconnected,
      isRtdbConnected,
      onlineSeatIndex,
      playMode,
      scheduleTimer,
      showCaptureCelebration,
      showTimedNotice,
    ]
  );

  const isWaitingRoomOpen =
    playMode === 'online' && activeRoom !== null && activeRoom.status === 'waiting';
  const showOnlineLobbyModal = onlineModalTab !== null || isWaitingRoomOpen;

  return (
    <div className="relative h-[100dvh] w-screen p-1.5 sm:p-3 royal-gold-frame overflow-hidden select-none">
      <div
        className="pointer-events-none absolute inset-0 z-10 border-[3px] border-amber-200/35"
        aria-hidden="true"
      />

      {/* Rich Dark Royal Blue Damask Arena */}
      <div className="relative w-full h-full royal-damask-bg rounded-md overflow-hidden flex items-center justify-center shadow-[inset_0_0_28px_rgba(0,0,0,0.72)]">
        {/* Top Changa Po Mini Logo Branding (clear of corner HUDs) */}
        <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/65 border border-amber-400/40 shadow-md">
          <ChangaPoMiniLogo size={16} />
          <span className="font-royal text-[11px] sm:text-xs font-extrabold tracking-[0.14em] text-amber-200">
            CHANGA PO
          </span>
        </div>

        {/* Enlarged 5x5 Royal Board maximized for mobile screen width */}
        <div className="relative z-10 flex items-center justify-center portrait:w-[min(calc(100vw-16px),calc(100dvh-164px))] portrait:h-[min(calc(100vw-16px),calc(100dvh-164px))] landscape:w-[min(calc(100dvh-42px),calc(100vw-230px))] landscape:h-[min(calc(100dvh-42px),calc(100vw-230px))]">
          <RoyalBoard
            gameState={effectiveGameState}
            legalMoves={legalMoves}
            moveAnim={moveAnim}
            captureAnims={captureAnims}
            onSelectToken={handleSelectToken}
          />
        </div>

        {/* Single Compact Online Status Pill (cleanly positioned, zero overlap & zero repeated popups) */}
        {playMode === 'online' && activeRoom && activeRoom.status === 'playing' && (
          <div className="pointer-events-none absolute portrait:top-[76px] landscape:top-9 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/85 border border-amber-400/50 text-[10px] sm:text-[11px] font-bold text-amber-100 shadow whitespace-nowrap">
            {isRtdbConnected ? (
              <Wifi className="w-3 h-3 text-emerald-300 shrink-0" />
            ) : (
              <WifiOff className="w-3 h-3 text-rose-300 shrink-0" />
            )}
            <span className="font-dice tracking-wider text-amber-300">{activeRoom.code}</span>
            <span className="text-amber-300/60" aria-hidden="true">·</span>
            {!isRtdbConnected ? (
              <span className="text-rose-300">Reconnecting…</span>
            ) : activeTurnPlayerDisconnected ? (
              <span className="text-amber-300">
                Waiting for {activeTurnPlayerName}…
              </span>
            ) : (
              <span className="text-emerald-300">Live</span>
            )}
          </div>
        )}

        {onlineNotice && (
          <div className="pointer-events-none fixed bottom-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-xl bg-slate-950/90 border border-amber-400/70 text-xs font-bold text-amber-100 shadow-xl">
            {onlineNotice}
          </div>
        )}

        {/* Four Corner Player HUDs */}
        {PLAYERS_CONFIG.filter((player) =>
          effectiveGameState.activePlayerIndices.includes(player.index)
        ).map((player) => {
          const seatUid =
            playMode === 'online' && activeRoom
              ? activeRoom.seats?.[String(player.index)]
              : undefined;
          const onlinePlayer =
            seatUid && activeRoom?.players ? activeRoom.players[seatUid] : undefined;
          const isSeatDisconnected = Boolean(
            playMode === 'online' && onlinePlayer && !onlinePlayer.connected
          );
          const isYou = Boolean(
            playMode === 'online' && myOnlineUid && seatUid === myOnlineUid
          );
          const canRollHere =
            playMode === 'offline' ? true : isLocalTurnAllowed && onlineSeatIndex === player.index;

          const isActivePlayer = effectiveGameState.currentPlayerIndex === player.index;
          return (
            <CornerPlayerHud
              key={player.id}
              player={player}
              customName={effectivePlayerNames[player.index]}
              lang={lang}
              isCurrentTurn={isActivePlayer}
              isPaused={
                isMenuOpen ||
                showSetupModal ||
                showIntro ||
                showOnlineLobbyModal
              }
              turnPhase={effectiveGameState.turnPhase}
              lastRoll={effectiveGameState.lastRolls[player.index]}
              rollingDisplayNumber={isActivePlayer ? rollingRoll : null}
              rollingTargetNumber={isActivePlayer ? rollingRoll : null}
              isFinalRollReveal={isActivePlayer ? isRollReveal : false}
              bonusKey={isActivePlayer ? effectiveGameState.bonusKey : null}
              bonusValue={isActivePlayer ? effectiveGameState.bonusValue : null}
              canInteract={canRollHere}
              connectionLost={isSeatDisconnected}
              isYou={isYou}
              onRoll={handleRollDice}
            />
          );
        })}

        {/* Compact Top/Left Controls (Menu + Players/Lobby) — zero HUD overlap */}
        <div className="pointer-events-none absolute z-30 flex gap-2 portrait:top-9 portrait:left-1/2 portrait:-translate-x-1/2 portrait:flex-row landscape:left-2.5 sm:landscape:left-4 landscape:top-1/2 landscape:-translate-y-1/2 landscape:flex-col">
          <button
            type="button"
            onClick={() => {
              soundFX.playButtonClick();
              setIsMenuOpen(true);
            }}
            aria-label="Game Menu"
            className="pointer-events-auto min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-blue-950/90 border border-amber-400/75 text-amber-200 hover:bg-blue-900 active:scale-95 transition-transform cursor-pointer shadow-md"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playButtonClick();
              if (playMode === 'online') {
                setOnlineModalTab('friends');
              } else {
                setShowSetupModal(true);
              }
            }}
            aria-label="Players and Online Rooms"
            className="pointer-events-auto min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-blue-950/90 border border-amber-400/75 text-amber-200 hover:bg-blue-900 active:scale-95 transition-transform cursor-pointer shadow-md"
          >
            <Users className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Bottom/Right Controls (Sound Toggle + Restart/Leave) — zero HUD overlap */}
        <div className="pointer-events-none absolute z-30 flex gap-2 portrait:bottom-2.5 portrait:left-1/2 portrait:-translate-x-1/2 portrait:flex-row landscape:right-2.5 sm:landscape:right-4 landscape:top-1/2 landscape:-translate-y-1/2 landscape:flex-col">
          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
            className="pointer-events-auto min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-blue-950/90 border border-amber-400/75 text-amber-200 hover:bg-blue-900 active:scale-95 transition-transform cursor-pointer shadow-md"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {playMode === 'offline' ? (
            <button
              type="button"
              onClick={handleRestartGame}
              aria-label="Restart game"
              className="pointer-events-auto min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-blue-950/90 border border-amber-400/75 text-amber-200 hover:bg-blue-900 active:scale-95 transition-transform cursor-pointer shadow-md"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleLeaveOnlineRoom(null)}
              aria-label="Leave online room"
              className="pointer-events-auto min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-rose-950/90 border border-rose-400/75 text-rose-200 hover:bg-rose-900 active:scale-95 transition-transform cursor-pointer shadow-md"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Cinematic Launch Intro Screen */}
      {showIntro && (
        <IntroScreen
          sfxEnabled={soundEnabled}
          onToggleSfx={handleToggleSound}
          onComplete={() => setShowIntro(false)}
        />
      )}

      {/* Setup Screen: Offline 2P/3P/4P or Play With Friends / Random Players (Guest Mode, no login wall) */}
      {!showIntro && showSetupModal && (
        <Suspense fallback={null}>
          <OpenScreen
            lang={lang}
            playerCount={playerCount}
            playerNames={playerNames}
            onChangeLang={(next) => {
              soundFX.playButtonClick();
              setLang(next);
            }}
            onChangePlayerCount={handleChangePlayerCount}
            onChangePlayerName={handleChangePlayerName}
            onOpenGame={handleCloseSetupModal}
            onOpenFriendsOnline={() => {
              soundFX.playButtonClick();
              setShowSetupModal(false);
              setOnlineModalTab('friends');
            }}
            onOpenRandomOnline={() => {
              soundFX.playButtonClick();
              setShowSetupModal(false);
              setOnlineModalTab('random');
            }}
          />
        </Suspense>
      )}

      {/* Online Multiplayer Lobby & Waiting Room */}
      {!showIntro && showOnlineLobbyModal && (
        <Suspense fallback={null}>
          <OnlineLobbyModal
            lang={lang}
            initialTab={onlineModalTab || 'friends'}
            initialJoinCode={inviteJoinCode}
            initialPlayerName={onlinePlayerName}
            initialPlayerCount={playerCount}
            authMode="guest"
            activeRoom={activeRoom}
            myUid={myOnlineUid}
            isConnected={isRtdbConnected}
            onJoinOrCreateRoom={(roomCode, uid, name) => {
              lastProcessedSeqRef.current = -1;
              setInviteJoinCode('');
              setOnlinePlayerName(name);
              setMyOnlineUid(uid);
              setActiveRoomCode(roomCode);
              setPlayMode('online');
              setOnlineModalTab(null);
              if (window.location.search.includes('room=')) {
                window.history.replaceState({}, '', window.location.pathname);
              }
            }}
            onLeftRoom={() => {
              void handleLeaveOnlineRoom('friends');
            }}
            onClose={() => {
              setOnlineModalTab(null);
              setInviteJoinCode('');
              if (playMode === 'offline') {
                setShowSetupModal(true);
              }
            }}
          />
        </Suspense>
      )}

      {/* 3-Option Game Menu (Sound, Game Rules, About This Game) */}
      {isMenuOpen && (
        <Suspense fallback={null}>
          <PauseOverlay
            soundEnabled={soundEnabled}
            volume={volume}
            onToggleSound={handleToggleSound}
            onChangeVolume={handleChangeVolume}
            onClose={() => setIsMenuOpen(false)}
          />
        </Suspense>
      )}

      {/* Character-Specific Premium Victory Celebration */}
      {effectiveGameState.turnPhase === 'GAME_OVER' &&
        effectiveGameState.winnerIndex !== null && (
          <Suspense fallback={null}>
            <VictoryOverlay
              winnerIndex={effectiveGameState.winnerIndex}
              playerNames={effectivePlayerNames}
              lang={lang}
              roomCode={playMode === 'online' ? activeRoomCode : null}
              onPlayAgain={() => {
                if (playMode === 'online') {
                  void handleLeaveOnlineRoom('friends');
                } else {
                  handleRestartGame();
                }
              }}
            />
          </Suspense>
        )}
    </div>
  );
}
