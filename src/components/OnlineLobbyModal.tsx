import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  LanguageCode,
  PLAYERS_CONFIG,
  PlayerCount,
  getActivePlayerIndices,
} from '../config/gameConfig';
import {
  AuthCheckResult,
  ensureAnonymousPlayer,
  firebaseAuth,
  getFirebaseAvailability,
  signInWithGooglePlayer,
  testFirestoreConnection,
} from '../firebase';
import {
  OnlineRoomRecord,
  createRoom,
  isValidRoomCodeFormat,
  joinRoom,
  leaveRoom,
  sanitizePlayerName,
  selectRoomColor,
  setPlayerReady,
  startMatchmakingSearch,
  startOnlineRoomGame,
} from '../services/multiplayerService';
import { soundFX } from '../utils/sound';
import { shareGameLink } from '../utils/shareGame';

export type OnlineLobbyTab = 'friends' | 'random';

const ANIMAL_IDENTITY_NAMES: Record<number, { en: string; hi: string }> = {
  0: { en: 'Royal Lion', hi: 'शाही शेर' },
  1: { en: 'Royal Tiger', hi: 'शाही बाघ' },
  2: { en: 'White Horse', hi: 'सफेद घोड़ा' },
  3: { en: 'Elephant', hi: 'हाथी' },
};

interface OnlineLobbyModalProps {
  lang: LanguageCode;
  initialTab: OnlineLobbyTab;
  initialJoinCode?: string;
  initialPlayerName?: string;
  initialPlayerCount?: PlayerCount;
  authMode?: 'google' | 'guest';
  activeRoom: OnlineRoomRecord | null;
  myUid: string | null;
  isConnected: boolean;
  onJoinOrCreateRoom: (roomCode: string, uid: string, playerName: string) => void;
  onLeftRoom: () => void;
  onClose: () => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  lang,
  initialTab,
  initialJoinCode = '',
  initialPlayerName = '',
  initialPlayerCount = 4,
  authMode = 'guest',
  activeRoom,
  myUid,
  isConnected,
  onJoinOrCreateRoom,
  onLeftRoom,
  onClose,
}) => {
  const [tab, setTab] = useState<OnlineLobbyTab>(initialTab);
  const [playerName, setPlayerName] = useState(() => initialPlayerName || '');
  const [createCount, setCreateCount] = useState<PlayerCount>(initialPlayerCount);
  const [preferredColor, setPreferredColor] = useState<number>(0);
  const [joinCode, setJoinCode] = useState(() => initialJoinCode.toUpperCase());

  const [randomCount, setRandomCount] = useState<PlayerCount>(initialPlayerCount);
  const [isSearchingRandom, setIsSearchingRandom] = useState(false);
  const [queueCount, setQueueCount] = useState(0);
  const cancelSearchRef = useRef<(() => void) | null>(null);

  const [checkingBackend, setCheckingBackend] = useState(true);
  const [firestoreReachable, setFirestoreReachable] = useState(true);
  const [firestoreStatusMsg, setFirestoreStatusMsg] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthCheckResult | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<'code' | 'invite' | null>(null);

  const availability = useMemo(() => getFirebaseAvailability(), []);

  const [localAuthMode, setLocalAuthMode] = useState<'guest' | 'google'>(authMode);

  const checkFirebaseSetup = useCallback(async (forceRetry = false) => {
    setCheckingBackend(true);
    setErrorMsg(null);
    const currentUser = firebaseAuth?.currentUser;
    const authPromise: Promise<AuthCheckResult> =
      localAuthMode === 'google'
        ? currentUser && !currentUser.isAnonymous
          ? Promise.resolve({ ok: true, user: currentUser })
          : signInWithGooglePlayer()
        : ensureAnonymousPlayer(false);

    const [fsConn, authRes] = await Promise.all([
      testFirestoreConnection(forceRetry),
      authPromise,
    ]);
    setFirestoreReachable(fsConn.ok);
    setFirestoreStatusMsg(fsConn.ok ? null : fsConn.message || null);
    setAuthStatus(authRes);
    if (authRes.ok && authRes.user.displayName) {
      setPlayerName((prev) => prev || sanitizePlayerName(authRes.user.displayName || '', 'Player'));
    }
    setCheckingBackend(false);
  }, [localAuthMode]);

  useEffect(() => {
    void checkFirebaseSetup(false);
  }, [checkFirebaseSetup]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setCreateCount(initialPlayerCount);
    setRandomCount(initialPlayerCount);
  }, [initialPlayerCount]);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode.toUpperCase());
      setTab('friends');
    }
  }, [initialJoinCode]);

  useEffect(() => {
    const active = getActivePlayerIndices(createCount);
    if (!active.includes(preferredColor)) {
      setPreferredColor(active[0]);
    }
  }, [createCount, preferredColor]);

  useEffect(() => {
    return () => {
      if (cancelSearchRef.current) {
        cancelSearchRef.current();
        cancelSearchRef.current = null;
      }
    };
  }, []);

  const handleGoogleSignIn = async () => {
    soundFX.playButtonClick();
    setErrorMsg(null);
    setBusyAction('google-auth');
    try {
      const res = await signInWithGooglePlayer();
      setAuthStatus(res);
      if (res.ok && res.user.displayName) {
        setPlayerName((prev) => prev || sanitizePlayerName(res.user.displayName || '', 'Player'));
      } else if (!res.ok) {
        setErrorMsg(res.message);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    soundFX.playButtonClick();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedState('code');
      window.setTimeout(() => setCopiedState((prev) => (prev === 'code' ? null : prev)), 2000);
    } catch {
      setErrorMsg(`Room Code: ${code}`);
    }
  };

  const handleShareInvite = async (code: string) => {
    soundFX.playButtonClick();
    const res = await shareGameLink({ roomCode: code });
    if (res === 'copied') {
      setCopiedState('invite');
      window.setTimeout(() => setCopiedState((prev) => (prev === 'invite' ? null : prev)), 2200);
    } else if (res === 'unavailable') {
      setErrorMsg(`Room Code: ${code}`);
    }
  };

  const handleCreateRoom = async () => {
    soundFX.playButtonClick();
    setErrorMsg(null);
    setBusyAction('create');
    try {
      const cleanName = sanitizePlayerName(playerName, 'Host');
      const result = await createRoom({
        playerName: cleanName,
        playerCount: createCount,
        preferredColorIndex: preferredColor,
        mode: 'friends',
      });
      onJoinOrCreateRoom(result.roomCode, result.uid, cleanName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinRoom = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    soundFX.playButtonClick();
    setErrorMsg(null);

    const normalized = joinCode.trim().toUpperCase();
    if (!isValidRoomCodeFormat(normalized)) {
      setErrorMsg(
        lang === 'hi'
          ? 'कृपया 6 अक्षरों का सही रूम कोड दर्ज करें।'
          : 'Please enter a valid 6-character room code.'
      );
      return;
    }

    setBusyAction('join');
    try {
      const cleanName = sanitizePlayerName(playerName, 'Player');
      const result = await joinRoom({
        roomCode: normalized,
        playerName: cleanName,
      });
      onJoinOrCreateRoom(result.roomCode, result.uid, cleanName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartRandomMatchmaking = () => {
    soundFX.playButtonClick();
    setErrorMsg(null);
    if (cancelSearchRef.current) {
      cancelSearchRef.current();
      cancelSearchRef.current = null;
    }

    const cleanName = sanitizePlayerName(playerName, 'Player');
    setIsSearchingRandom(true);
    setQueueCount(1);

    cancelSearchRef.current = startMatchmakingSearch({
      playerName: cleanName,
      playerCount: randomCount,
      onQueueCount: (count) => {
        setQueueCount(Math.max(1, count));
      },
      onMatched: (matchedCode, uid) => {
        cancelSearchRef.current = null;
        setIsSearchingRandom(false);
        onJoinOrCreateRoom(matchedCode, uid, cleanName);
      },
      onError: (err) => {
        cancelSearchRef.current = null;
        setIsSearchingRandom(false);
        setErrorMsg(err.message || 'Matchmaking error occurred.');
      },
    });
  };

  const handleCancelRandomMatchmaking = () => {
    soundFX.playButtonClick();
    if (cancelSearchRef.current) {
      cancelSearchRef.current();
      cancelSearchRef.current = null;
    }
    setIsSearchingRandom(false);
    setQueueCount(0);
  };

  const handleSelectSeatColor = async (colorIndex: number) => {
    if (!activeRoom) return;
    soundFX.playButtonClick();
    setErrorMsg(null);
    setBusyAction(`color-${colorIndex}`);
    try {
      await selectRoomColor(activeRoom.code, colorIndex);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not change color.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleReady = async () => {
    if (!activeRoom || !myUid) return;
    const me = activeRoom.players?.[myUid];
    if (!me) return;
    soundFX.playButtonClick();
    setErrorMsg(null);
    setBusyAction('ready');
    try {
      await setPlayerReady(activeRoom.code, !me.ready);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update ready state.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartRoomMatch = async () => {
    if (!activeRoom) return;
    soundFX.playButtonClick();
    setErrorMsg(null);
    setBusyAction('start');
    try {
      await startOnlineRoomGame(activeRoom.code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not start online match.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLeaveCurrentRoom = async () => {
    if (!activeRoom) {
      onLeftRoom();
      return;
    }
    soundFX.playButtonClick();
    setErrorMsg(null);
    setBusyAction('leave');
    try {
      await leaveRoom(activeRoom.code);
      onLeftRoom();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error leaving room.');
    } finally {
      setBusyAction(null);
    }
  };

  const renderBackendSetupView = () => {
    const authReason = authStatus && !authStatus.ok ? authStatus.reason : null;
    const isAnonDisabled = authReason === 'ANON_AUTH_DISABLED';

    return (
      <div className="space-y-3.5 text-left">
        {/* Cloud Firestore Status Box */}
        <div className="rounded-xl border border-amber-400/45 bg-blue-950/85 p-3.5 space-y-2.5">
          <div className="flex items-start gap-2.5">
            {availability.isFirestoreReady && firestoreReachable ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <h3 className="font-royal text-sm font-extrabold text-amber-200">
                Online Multiplayer Setup Status (Cloud Firestore)
              </h3>
              <p className="text-xs text-amber-100/90 leading-relaxed">
                {availability.isFirestoreReady && firestoreReachable
                  ? 'Cloud Firestore pehle se enabled aur ready hai! Aapko alag se Realtime Database, koi URL, ya extra secret banane ki zaroorat nahi hai.'
                  : firestoreStatusMsg ||
                    'Cloud Firestore connection check karein ya internet connection verify karein.'}
              </p>
              <p className="text-[11px] text-amber-200/80">
                Project: <span className="font-mono text-amber-300">{availability.projectId || 'Not set'}</span> · DB:{' '}
                <span className="font-mono text-amber-300">{availability.firestoreDatabaseId}</span>
              </p>
            </div>
          </div>

          {/* Remaining Step Guide in Simple Hindi */}
          <div className="rounded-lg bg-slate-950/75 border border-amber-400/25 p-3 text-xs text-amber-100/90 space-y-2">
            {!availability.isFirestoreReady || !firestoreReachable ? (
              <>
                <p className="font-bold text-amber-300">Baaki Steps (Simple Guide):</p>
                <ol className="list-decimal pl-4 space-y-1 text-[11px] leading-relaxed">
                  <li>Apna internet connection check karein.</li>
                  <li>
                    Firebase Console me Project <strong className="text-amber-200">{availability.projectId}</strong> →{' '}
                    <strong className="text-amber-200">Firestore Database</strong> open karke check karein ki database active hai.
                  </li>
                  <li>Offline / Local mode bina kisi setup ke turant chalta rahega.</li>
                </ol>
              </>
            ) : isAnonDisabled ? (
              <>
                <p className="font-bold text-amber-300">Sirf Player Login Step Baaki Hai:</p>
                <p className="text-[11px] leading-relaxed text-amber-100/85">
                  Starter Tier me <strong className="text-emerald-300">Google Login</strong> pehle se chalu hai — neeche button daba kar turant khel sakte hain.
                </p>
                <p className="text-[11px] leading-relaxed text-amber-200/75">
                  (Optional Guest Login ke liye: Firebase Console → Authentication → Sign-in method →{' '}
                  <strong className="text-amber-200">Anonymous</strong> ko Enable aur Save karein.)
                </p>
              </>
            ) : (
              <p className="text-[11px] text-rose-200">
                {authStatus && !authStatus.ok ? authStatus.message : 'Authentication check poora nahi hua.'}
              </p>
            )}
          </div>
        </div>

        {/* Actions: Google Login (Instant Starter Tier) + Recheck + Play Offline */}
        <div className="flex flex-col gap-2">
          {availability.isFirestoreReady && firestoreReachable && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleGoogleSignIn()}
              className="w-full min-h-[46px] px-4 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 border border-amber-200 font-extrabold text-xs flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer shadow-lg disabled:opacity-60"
            >
              {busyAction === 'google-auth' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              Google se Sign-In Karein (Turant Online Khelein)
            </button>
          )}

          {localAuthMode === 'google' && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => {
                soundFX.playButtonClick();
                setLocalAuthMode('guest');
              }}
              className="w-full min-h-[40px] px-4 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-extrabold text-xs flex items-center justify-center gap-2 hover:bg-emerald-500/30 cursor-pointer"
            >
              Continue in Guest Mode
            </button>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                void checkFirebaseSetup(true);
              }}
              disabled={checkingBackend}
              className="flex-1 min-h-[42px] px-4 rounded-xl bg-blue-900/90 border border-amber-400/50 text-amber-100 font-bold text-xs flex items-center justify-center gap-2 hover:bg-blue-800 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${checkingBackend ? 'animate-spin' : ''}`} />
              Dobara Check Karein
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                onClose();
              }}
              className="flex-1 min-h-[42px] px-4 rounded-xl bg-blue-950/80 border border-amber-400/40 text-amber-100 font-bold text-xs flex items-center justify-center gap-2 hover:bg-blue-900 cursor-pointer"
            >
              Offline Mode me Khelein
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderWaitingRoom = (room: OnlineRoomRecord) => {
    const activeIndices = getActivePlayerIndices(room.playerCount);
    const seats = room.seats || {};
    const players = room.players || {};
    const me = myUid ? players[myUid] : undefined;
    const isHost = Boolean(myUid && room.hostUid === myUid);
    const hostPlayer = players[room.hostUid];

    let filledSeats = 0;
    let readySeats = 0;
    for (const idx of activeIndices) {
      const occUid = seats[String(idx)];
      const occPlayer = occUid ? players[occUid] : undefined;
      if (occPlayer) {
        filledSeats++;
        if (occPlayer.ready) readySeats++;
      }
    }
    const canStartGame = isHost && filledSeats === room.playerCount && readySeats === room.playerCount;

    return (
      <div className="space-y-3.5">
        <div className="rounded-xl bg-blue-950/85 border border-amber-400/45 p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80">
                Room Code
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  isConnected
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                }`}
              >
                {isConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {isConnected ? 'Firestore Live' : 'Offline'}
              </span>
            </div>
            <div className="font-dice text-2xl sm:text-3xl font-black tracking-[0.22em] text-amber-300 mt-0.5">
              {room.code}
            </div>
            <p className="text-[11px] text-amber-100/75 mt-0.5">
              Host: <span className="font-bold text-amber-200">{hostPlayer?.name || 'Host'}</span> ·{' '}
              {filledSeats}/{room.playerCount} Players
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCode(room.code)}
              className="min-h-[40px] px-3 rounded-xl bg-blue-900/90 border border-amber-400/50 text-amber-100 text-xs font-extrabold flex items-center gap-1.5 hover:bg-blue-800 active:scale-95 transition-all cursor-pointer"
            >
              {copiedState === 'code' ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-amber-300" />
              )}
              {copiedState === 'code' ? 'COPIED!' : 'COPY ROOM CODE'}
            </button>

            <button
              type="button"
              onClick={() => void handleShareInvite(room.code)}
              className="min-h-[40px] px-3 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 hover:brightness-105 active:scale-95 transition-all cursor-pointer shadow"
            >
              {copiedState === 'invite' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              {copiedState === 'invite' ? 'INVITE COPIED!' : 'SHARE INVITE'}
            </button>
          </div>
        </div>

        {me && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-amber-200/85 block text-left">
              Select Your Kingdom & Colour
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {activeIndices.map((idx) => {
                const cfg = PLAYERS_CONFIG[idx];
                const animal = ANIMAL_IDENTITY_NAMES[idx];
                const occupantUid = seats[String(idx)];
                const takenByOther = Boolean(occupantUid && occupantUid !== myUid);
                const isMine = me.colorIndex === idx;

                return (
                  <button
                    key={cfg.id}
                    type="button"
                    disabled={takenByOther || busyAction !== null}
                    onClick={() => void handleSelectSeatColor(idx)}
                    className={`min-h-[42px] px-2 py-1.5 rounded-xl border text-left flex items-center gap-2 transition-all ${
                      isMine
                        ? 'bg-amber-400/20 border-amber-300 text-amber-50 ring-1 ring-amber-300'
                        : takenByOther
                        ? 'bg-slate-900/50 border-slate-700/60 text-slate-400 opacity-50 cursor-not-allowed'
                        : 'bg-blue-950/70 border-amber-400/30 text-amber-100 hover:bg-blue-900/80 cursor-pointer'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-sm border border-white/60 shrink-0"
                      style={{ backgroundColor: cfg.colors.primary }}
                    />
                    <div className="min-w-0 leading-tight">
                      <div className="text-[11px] font-extrabold truncate">{cfg.labelEn}</div>
                      <div className="text-[10px] text-amber-200/75 truncate">
                        {lang === 'hi' ? animal.hi : animal.en}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-amber-200/85 block text-left">
            Players ({filledSeats}/{room.playerCount})
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeIndices.map((idx) => {
              const cfg = PLAYERS_CONFIG[idx];
              const animal = ANIMAL_IDENTITY_NAMES[idx];
              const occupantUid = seats[String(idx)];
              const occupant = occupantUid ? players[occupantUid] : undefined;
              const slotIsHost = Boolean(occupant && occupant.uid === room.hostUid);
              const slotIsMe = Boolean(occupant && occupant.uid === myUid);

              return (
                <div
                  key={cfg.id}
                  className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                    occupant
                      ? 'bg-blue-950/80 border-amber-400/40'
                      : 'bg-blue-950/35 border-dashed border-amber-400/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg border border-amber-200/70 flex items-center justify-center shrink-0 text-[11px] font-black shadow-inner"
                      style={{
                        backgroundColor: cfg.colors.primary,
                        color: cfg.colors.contrastText,
                      }}
                    >
                      {cfg.labelEn[0]}
                    </div>
                    <div className="min-w-0 text-left">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-amber-50 truncate">
                          {occupant ? occupant.name : 'Empty Slot'}
                        </span>
                        {slotIsHost && (
                          <Crown
                            className="w-3.5 h-3.5 text-amber-300 shrink-0"
                            aria-label="Room Host"
                          />
                        )}
                        {slotIsMe && (
                          <span className="text-[10px] font-bold text-amber-300">(You)</span>
                        )}
                      </div>
                      <div className="text-[10px] text-amber-200/75 truncate">
                        {cfg.labelEn} · {lang === 'hi' ? animal.hi : animal.en}
                      </div>
                    </div>
                  </div>

                  {occupant ? (
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                          occupant.ready
                            ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                            : 'bg-amber-500/15 text-amber-200/80 border border-amber-400/30'
                        }`}
                      >
                        {occupant.ready ? 'READY' : 'WAITING'}
                      </span>
                      <span
                        className={`text-[9px] font-bold ${
                          occupant.connected ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {occupant.connected ? '● Connected' : '○ Offline'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[10px] font-semibold text-amber-200/45 shrink-0">
                      Waiting…
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          {me && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleToggleReady()}
              className={`flex-1 min-h-[46px] px-4 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                me.ready
                  ? 'bg-emerald-500 text-slate-950 border border-emerald-200 hover:brightness-105'
                  : 'bg-blue-900/90 text-amber-100 border border-amber-400/60 hover:bg-blue-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              {me.ready ? 'READY ✓ (TAP TO UNREADY)' : 'MARK READY'}
            </button>
          )}

          {isHost && (
            <button
              type="button"
              disabled={!canStartGame || busyAction !== null}
              onClick={() => void handleStartRoomMatch()}
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 border border-amber-200 font-extrabold text-xs flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-lg"
            >
              {busyAction === 'start' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              START GAME
            </button>
          )}

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleLeaveCurrentRoom()}
            className="min-h-[46px] px-4 rounded-xl bg-rose-950/70 border border-rose-400/45 text-rose-100 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-rose-900/80 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Leave
          </button>
        </div>

        {isHost && !canStartGame && (
          <p className="text-[11px] text-amber-200/80 text-center">
            {filledSeats < room.playerCount
              ? `Invite ${room.playerCount - filledSeats} more player(s) to fill all seats.`
              : 'All players must mark Ready before starting the game.'}
          </p>
        )}
      </div>
    );
  };

  const renderFriendsLobby = () => {
    const activeCreateIndices = getActivePlayerIndices(createCount);

    return (
      <div className="space-y-4">
        <form
          onSubmit={handleJoinRoom}
          className="rounded-xl bg-blue-950/75 border border-amber-400/35 p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-amber-300" />
              JOIN EXISTING ROOM
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="6-CHAR CODE"
              aria-label="Room Code"
              className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-slate-950/70 border border-amber-400/40 text-amber-100 font-dice text-base font-extrabold tracking-[0.22em] placeholder:text-amber-200/35 placeholder:tracking-normal placeholder:text-xs focus:outline-none focus:border-amber-300 uppercase"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="min-h-[44px] px-4 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              {busyAction === 'join' ? 'JOINING...' : 'JOIN ROOM'}
            </button>
          </div>
        </form>

        <div className="rounded-xl bg-blue-950/75 border border-amber-400/35 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-300" />
              CREATE NEW ROOM
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {([2, 3, 4] as PlayerCount[]).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => {
                  soundFX.playButtonClick();
                  setCreateCount(cnt);
                }}
                className={`min-h-[40px] rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                  createCount === cnt
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-slate-950/50 text-amber-100 border-amber-400/30 hover:bg-blue-900/60'
                }`}
              >
                {cnt} Players
              </button>
            ))}
          </div>

          <div className="space-y-1.5 text-left">
            <span className="text-[11px] font-bold text-amber-200/80">Your Kingdom & Colour</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {activeCreateIndices.map((idx) => {
                const cfg = PLAYERS_CONFIG[idx];
                const animal = ANIMAL_IDENTITY_NAMES[idx];
                const selected = preferredColor === idx;
                return (
                  <button
                    key={cfg.id}
                    type="button"
                    onClick={() => {
                      soundFX.playButtonClick();
                      setPreferredColor(idx);
                    }}
                    className={`min-h-[40px] px-2 py-1 rounded-xl border text-left flex items-center gap-1.5 transition-all cursor-pointer ${
                      selected
                        ? 'bg-amber-400/20 border-amber-300 text-amber-50'
                        : 'bg-slate-950/45 border-amber-400/25 text-amber-100/80 hover:bg-blue-900/50'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm border border-white/60 shrink-0"
                      style={{ backgroundColor: cfg.colors.primary }}
                    />
                    <div className="min-w-0 leading-tight">
                      <div className="text-[11px] font-extrabold truncate">{cfg.labelEn}</div>
                      <div className="text-[9px] text-amber-200/75 truncate">{animal.en}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleCreateRoom()}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 border border-amber-200 font-extrabold text-xs tracking-wide hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer shadow-lg disabled:opacity-50"
          >
            {busyAction === 'create' ? 'CREATING ROOM...' : 'CREATE ROOM'}
          </button>
        </div>
      </div>
    );
  };

  const renderRandomLobby = () => {
    return (
      <div className="rounded-xl bg-blue-950/75 border border-emerald-400/35 p-4 space-y-4">
        {!isSearchingRandom ? (
          <>
            <div className="text-left space-y-1">
              <h3 className="text-xs font-extrabold text-emerald-200 tracking-wide">
                GLOBAL RANDOM MATCHMAKING
              </h3>
              <p className="text-[11px] text-amber-100/80">
                Choose match size and get paired automatically with other live online players.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {([2, 3, 4] as PlayerCount[]).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    soundFX.playButtonClick();
                    setRandomCount(cnt);
                  }}
                  className={`min-h-[42px] rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                    randomCount === cnt
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-slate-950/50 text-amber-100 border-amber-400/30 hover:bg-blue-900/60'
                  }`}
                >
                  {cnt} Players
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleStartRandomMatchmaking}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-b from-emerald-300 via-emerald-400 to-emerald-500 text-slate-950 border border-emerald-200 font-extrabold text-sm tracking-wide hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer shadow-lg"
            >
              FIND MATCH
            </button>
          </>
        ) : (
          <div className="py-4 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-300/60 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-emerald-300 animate-spin" />
            </div>
            <div>
              <p className="font-royal text-sm font-extrabold text-amber-200">
                Searching for {randomCount} Players…
              </p>
              <p className="text-xs text-amber-100/80 mt-1">
                Players in queue: <span className="font-bold text-emerald-300">{queueCount}</span> /{' '}
                {randomCount}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCancelRandomMatchmaking}
              className="min-h-[40px] px-5 rounded-xl bg-rose-950/75 border border-rose-400/45 text-rose-100 text-xs font-bold hover:bg-rose-900/80 cursor-pointer"
            >
              Cancel Search
            </button>
          </div>
        )}
      </div>
    );
  };

  const backendReady =
    availability.isFirestoreReady && firestoreReachable && Boolean(authStatus?.ok);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/82 flex items-center justify-center p-3 sm:p-5 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Online Multiplayer"
    >
      <div className="w-full max-w-lg max-h-full overflow-y-auto bg-[#0C255C] border-2 border-amber-400 rounded-2xl p-4 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] flex flex-col gap-3.5 text-amber-50">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 pb-2.5">
          <div>
            <h2 className="font-royal text-base sm:text-lg font-extrabold text-amber-300 tracking-wide">
              {activeRoom ? 'ONLINE WAITING ROOM' : 'CHANGA PO ONLINE'}
            </h2>
            <p className="text-[11px] text-amber-100/75">
              {activeRoom
                ? 'Share the room code so friends can join your kingdom.'
                : 'Cloud Firestore powered live matches — zero extra setup required.'}
            </p>
          </div>
          {!activeRoom && (
            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                if (cancelSearchRef.current) cancelSearchRef.current();
                onClose();
              }}
              aria-label="Close online lobby"
              className="min-w-[38px] min-h-[38px] rounded-xl bg-blue-950/80 border border-amber-400/40 text-amber-200 flex items-center justify-center hover:bg-blue-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="rounded-xl bg-rose-950/80 border border-rose-400/60 px-3 py-2 text-xs text-rose-100 font-semibold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Body */}
        {checkingBackend ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-amber-200">
            <Loader2 className="w-6 h-6 animate-spin text-amber-300" />
            <span className="text-xs font-bold">Connecting to Guest Online Mode…</span>
          </div>
        ) : !backendReady ? (
          renderBackendSetupView()
        ) : activeRoom && activeRoom.status === 'waiting' ? (
          renderWaitingRoom(activeRoom)
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-blue-950/75 border border-amber-400/25 px-3 py-1.5 text-[11px]">
              <span className="font-bold text-emerald-300">
                {authStatus?.ok && !authStatus.user.isAnonymous
                  ? `Google: ${authStatus.user.displayName || 'Signed In'}`
                  : 'Guest Mode Active (No Login Required)'}
              </span>
              {authStatus?.ok && authStatus.user.isAnonymous && (
                <button
                  type="button"
                  disabled={busyAction !== null || isSearchingRandom}
                  onClick={() => {
                    setLocalAuthMode('google');
                    void handleGoogleSignIn();
                  }}
                  className="text-[11px] font-extrabold text-amber-300 underline hover:text-amber-200 cursor-pointer disabled:opacity-50"
                >
                  Google Login (Optional)
                </button>
              )}
            </div>

            <label className="block text-left space-y-1">
              <span className="text-[11px] font-bold text-amber-200/85">Your Player Name</span>
              <input
                type="text"
                maxLength={14}
                disabled={isSearchingRandom}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your name"
                className="w-full min-h-[42px] px-3 rounded-xl bg-blue-950/80 border border-amber-400/40 text-xs font-bold text-amber-50 placeholder:text-amber-200/40 focus:outline-none focus:border-amber-300 disabled:opacity-60"
              />
            </label>

            <div className="grid grid-cols-2 gap-2 bg-blue-950/70 p-1 rounded-xl border border-amber-400/25">
              <button
                type="button"
                disabled={isSearchingRandom}
                onClick={() => {
                  soundFX.playButtonClick();
                  setErrorMsg(null);
                  setTab('friends');
                }}
                className={`min-h-[38px] rounded-lg text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                  tab === 'friends'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-amber-100/80 hover:text-white'
                }`}
              >
                PLAY WITH FRIENDS
              </button>
              <button
                type="button"
                disabled={isSearchingRandom}
                onClick={() => {
                  soundFX.playButtonClick();
                  setErrorMsg(null);
                  setTab('random');
                }}
                className={`min-h-[38px] rounded-lg text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                  tab === 'random'
                    ? 'bg-emerald-400 text-slate-950 shadow'
                    : 'text-amber-100/80 hover:text-white'
                }`}
              >
                RANDOM PLAYERS
              </button>
            </div>

            {tab === 'friends' ? renderFriendsLobby() : renderRandomLobby()}
          </div>
        )}
      </div>
    </div>
  );
};
