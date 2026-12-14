import React, { useEffect, useRef, useState } from 'react';
import { LanguageCode, PlayerConfig } from '../config/gameConfig';
import { LOCALE_STRINGS } from '../config/i18n';
import { TurnPhase } from '../engine/gameEngine';

interface CornerPlayerHudProps {
  player: PlayerConfig;
  customName?: string;
  lang: LanguageCode;
  isCurrentTurn: boolean;
  isPaused: boolean;
  turnPhase: TurnPhase;
  lastRoll: number | null;
  rollingDisplayNumber: number | null;
  rollingTargetNumber?: number | null;
  isFinalRollReveal?: boolean;
  bonusKey: 'cut' | 'goal' | 'roll' | null;
  bonusValue: number | null;
  canInteract?: boolean;
  connectionLost?: boolean;
  isYou?: boolean;
  onRoll: (playerIndex: number) => void;
}

const PIP_COORDS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  9: [
    [24, 24],
    [50, 24],
    [76, 24],
    [24, 50],
    [50, 50],
    [76, 50],
    [24, 76],
    [50, 76],
    [76, 76],
  ],
};

function getPipColor(val: number): string {
  if (val === 1) return '#DC2626';
  if (val === 5 || val === 9) return '#B45309';
  return '#1E293B';
}

const CUBE_FACE_TRANSFORMS: Record<number, string> = {
  1: 'rotateX(-12deg) rotateY(14deg) rotateZ(0deg)',
  2: 'rotateX(-12deg) rotateY(-76deg) rotateZ(0deg)',
  3: 'rotateY(14deg) rotateX(-78deg) rotateZ(0deg)',
  5: 'rotateX(-12deg) rotateY(104deg) rotateZ(0deg)',
  9: 'rotateX(-12deg) rotateY(194deg) rotateZ(0deg)',
};

const CubeFace: React.FC<{
  value: number;
  transform: string;
  shade: string;
  isHighlighted?: boolean;
}> = React.memo(({ value, transform, shade, isHighlighted = false }) => {
  const pips = PIP_COORDS[value] ?? PIP_COORDS[5];
  const color = getPipColor(value);
  const r = value === 1 ? 15 : value === 9 ? 8.2 : 10.6;

  return (
    <div
      className="absolute inset-0 rounded-[7px] border border-[#8E6F43]/95 flex items-center justify-center"
      style={{
        transform,
        backfaceVisibility: 'hidden',
        background: isHighlighted
          ? 'linear-gradient(145deg, #FFFDF0 0%, #FEF3C7 58%, #FDE68A 100%)'
          : shade,
        boxShadow: isHighlighted
          ? 'inset 0 2px 4px rgba(255,255,255,0.98), inset 0 -2.5px 5px rgba(180,83,9,0.34), 0 0 8px rgba(253,224,71,0.4)'
          : 'inset 0 2px 3.5px rgba(255,255,255,0.94), inset 0 -2.5px 4.5px rgba(120,53,15,0.32)',
      }}
    >
      <svg viewBox="0 0 100 100" className="w-[84%] h-[84%]" aria-hidden="true">
        {pips.map(([px, py], i) => (
          <g key={i}>
            {/* Lower-right rim highlight for carved concave 3D pip feel */}
            <circle cx={px + 0.9} cy={py + 1.1} r={r} fill="rgba(255,255,255,0.72)" />
            <circle cx={px} cy={py} r={r} fill={color} />
            <circle
              cx={px - r * 0.22}
              cy={py - r * 0.24}
              r={r * 0.42}
              fill="rgba(0,0,0,0.22)"
            />
          </g>
        ))}
      </svg>
    </div>
  );
});

const AVATAR_STYLES: Record<
  number,
  { bg: string; innerGlow: string; head: string; rim: string }
> = {
  0: {
    bg: 'linear-gradient(145deg, #EF4444 0%, #991B1B 100%)',
    innerGlow: '#FCA5A5',
    head: '#FECACA',
    rim: '#7F1D1D',
  },
  1: {
    bg: 'linear-gradient(145deg, #22C55E 0%, #166534 100%)',
    innerGlow: '#86EFAC',
    head: '#BBF7D0',
    rim: '#14532D',
  },
  2: {
    bg: 'linear-gradient(145deg, #FACC15 0%, #A16207 100%)',
    innerGlow: '#FEF08A',
    head: '#FEF9C3',
    rim: '#713F12',
  },
  3: {
    bg: 'linear-gradient(145deg, #3B82F6 0%, #1E40AF 100%)',
    innerGlow: '#93C5FD',
    head: '#DBEAFE',
    rim: '#1E3A8A',
  },
};

export const CornerPlayerHud: React.FC<CornerPlayerHudProps> = React.memo(
  ({
    player,
    customName,
    lang,
    isCurrentTurn,
    isPaused,
    turnPhase,
    lastRoll,
    rollingDisplayNumber,
    rollingTargetNumber = null,
    isFinalRollReveal = false,
    bonusKey,
    bonusValue,
    canInteract = true,
    connectionLost = false,
    isYou = false,
    onRoll,
  }) => {
    const strings = LOCALE_STRINGS[lang];
    const canRoll = isCurrentTurn && !isPaused && canInteract && turnPhase === 'IDLE_TO_ROLL';
    const isRolling = isCurrentTurn && turnPhase === 'ROLLING';
    const isShowingFinalReveal = isRolling && isFinalRollReveal;

    // Only display active/relevant roll result; hide stale numbers on inactive players or fresh turn start
    const hasRelevantActiveRoll =
      isCurrentTurn &&
      (turnPhase === 'SELECT_TOKEN' || turnPhase === 'MOVING' || turnPhase === 'NO_MOVES') &&
      lastRoll !== null;

    const displayedValue = isRolling
      ? isShowingFinalReveal
        ? (rollingTargetNumber ?? rollingDisplayNumber)
        : null
      : hasRelevantActiveRoll
        ? lastRoll
        : null;

    const activeCubeFace = isRolling
      ? (rollingTargetNumber ?? rollingDisplayNumber ?? 5)
      : hasRelevantActiveRoll && lastRoll !== null
        ? lastRoll
        : 5;

    const cubeTargetTransform =
      !isRolling && !hasRelevantActiveRoll
        ? 'rotateX(-22deg) rotateY(28deg) rotateZ(0deg)'
        : (CUBE_FACE_TRANSFORMS[activeCubeFace] ?? CUBE_FACE_TRANSFORMS[5]);

    const [justLanded, setJustLanded] = useState(false);
    const wasRollingRef = useRef(false);
    const wasRevealedRef = useRef(false);
    useEffect(() => {
      if (isShowingFinalReveal) {
        wasRevealedRef.current = true;
      }
      if (wasRollingRef.current && !isRolling) {
        if (!wasRevealedRef.current) {
          setJustLanded(true);
          const timer = window.setTimeout(() => setJustLanded(false), 260);
          wasRollingRef.current = false;
          return () => window.clearTimeout(timer);
        }
        wasRevealedRef.current = false;
      }
      wasRollingRef.current = isRolling;
    }, [isRolling, isShowingFinalReveal]);

    const trimmedName = customName?.trim();
    const playerTitle = trimmedName || (lang === 'hi' ? player.labelHi : player.labelEn);

    let statusCue = '';
    if (connectionLost) {
      statusCue = lang === 'hi' ? 'ऑफ़लाइन' : 'Offline';
    } else if (isCurrentTurn) {
      if (turnPhase === 'ROLLING') statusCue = strings.rolling;
      else if (turnPhase === 'SELECT_TOKEN') statusCue = strings.selectToken;
      else if (turnPhase === 'MOVING') statusCue = strings.moving;
      else if (turnPhase === 'NO_MOVES') statusCue = strings.noMove;
      else if (bonusKey === 'cut') statusCue = strings.bonusCut;
      else if (bonusKey === 'goal') statusCue = strings.bonusGoal;
      else if (bonusKey === 'roll' && bonusValue !== null) statusCue = strings.bonusRoll(bonusValue);
      else statusCue = strings.yourTurn;
    }

    const cornerPosClass =
      player.index === 0
        ? 'top-2 left-2 sm:top-4 sm:left-4 items-start'
        : player.index === 1
          ? 'top-2 right-2 sm:top-4 sm:right-4 items-end'
          : player.index === 3
            ? 'bottom-2 left-2 sm:bottom-4 sm:left-4 items-start'
            : 'bottom-2 right-2 sm:bottom-4 sm:right-4 items-end';

    const isRightSide = player.index === 1 || player.index === 2;
    const isBottomSide = player.index === 2 || player.index === 3;
    const avatarTheme = AVATAR_STYLES[player.index] ?? AVATAR_STYLES[0];
    const showCube = isRolling || hasRelevantActiveRoll;

    const avatarCard = (
      <div
        className={`relative w-11 h-11 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-xl flex items-center justify-center shrink-0 transition-[transform,opacity] duration-200 ${
          isCurrentTurn ? 'opacity-100' : 'opacity-65'
        }`}
        style={{
          background: avatarTheme.bg,
          border: isCurrentTurn ? '2.5px solid #FDE047' : `2px solid ${avatarTheme.rim}`,
          boxShadow: isCurrentTurn
            ? '0 0 18px rgba(253, 224, 71, 0.72), inset 0 2px 4px rgba(255,255,255,0.4)'
            : '0 4px 10px rgba(0, 0, 0, 0.42), inset 0 2px 3px rgba(255,255,255,0.22)',
          transform: isCurrentTurn ? 'scale(1.04)' : 'scale(0.96)',
        }}
        aria-label={`${playerTitle} avatar`}
      >
        <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11" aria-hidden="true">
          <defs>
            <linearGradient id={`avatarBody-${player.index}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={avatarTheme.head} />
              <stop offset="100%" stopColor={avatarTheme.innerGlow} stopOpacity="0.88" />
            </linearGradient>
          </defs>
          <path
            d="M12 56 C12 43 21 37 32 37 C43 37 52 43 52 56 Z"
            fill={`url(#avatarBody-${player.index})`}
            stroke={avatarTheme.rim}
            strokeWidth="2.2"
          />
          <circle
            cx="32"
            cy="24"
            r="11.5"
            fill={`url(#avatarBody-${player.index})`}
            stroke={avatarTheme.rim}
            strokeWidth="2.2"
          />
          <path
            d="M21 22 C21 14 27 11 33 11 C39 11 43 15 43 21 C40 18 35 17 30 18 C25 19 23 20 21 22 Z"
            fill={avatarTheme.rim}
            opacity="0.72"
          />
        </svg>
      </div>
    );

    const diceButton = (
      <button
        type="button"
        onClick={() => onRoll(player.index)}
        disabled={!canRoll}
        aria-label={`${playerTitle} ${strings.rollBtn}${displayedValue ? ` (${displayedValue})` : ''}`}
        className={`pointer-events-auto relative w-11 h-11 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-xl flex items-center justify-center shrink-0 transition-[transform,opacity] duration-150 ${
          canRoll
            ? 'cursor-pointer hover:scale-105 active:scale-95'
            : 'cursor-default'
        } ${isCurrentTurn ? 'opacity-100 grayscale-0' : 'opacity-45 grayscale'}`}
        style={{
          background: isShowingFinalReveal
            ? 'radial-gradient(circle, rgba(253,224,71,0.34) 0%, rgba(15,23,42,0.55) 100%)'
            : isCurrentTurn
              ? 'radial-gradient(circle, rgba(30,58,138,0.6) 0%, rgba(10,25,66,0.92) 100%)'
              : 'radial-gradient(circle, rgba(30,41,59,0.55) 0%, rgba(15,23,42,0.8) 100%)',
          border: isShowingFinalReveal
            ? '2.5px solid #FEF08A'
            : canRoll || isRolling || isCurrentTurn
              ? '2.5px solid #FDE047'
              : '1.5px solid rgba(148, 163, 184, 0.4)',
          boxShadow: isShowingFinalReveal
            ? '0 0 22px rgba(253, 224, 71, 0.9), inset 0 0 10px rgba(254, 240, 138, 0.4)'
            : canRoll
              ? '0 0 16px rgba(253, 224, 71, 0.72), 0 6px 12px rgba(0, 0, 0, 0.45)'
              : isCurrentTurn
                ? '0 6px 12px rgba(0, 0, 0, 0.45)'
                : 'none',
        }}
      >
        {/* Grounded soft 3D shadow directly beneath dice cube (gradient instead of filter blur) */}
        <span
          className={`pointer-events-none absolute bottom-[2px] w-[76%] h-[11px] rounded-full ${
            isRolling && !isShowingFinalReveal ? 'animate-dice-shadow-roll' : ''
          }`}
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(2, 6, 23, 0.8) 0%, rgba(2, 6, 23, 0.4) 52%, rgba(2, 6, 23, 0) 76%)',
            opacity: showCube ? 0.85 : 0.35,
          }}
          aria-hidden="true"
        />

        <div
          className="pointer-events-none relative flex items-center justify-center w-full h-full [--cube-size:32px] [--cube-half:16px] sm:[--cube-size:40px] sm:[--cube-half:20px] md:[--cube-size:46px] md:[--cube-half:23px]"
          style={{ perspective: '320px' }}
        >
          <div
            className={`relative flex items-center justify-center ${
              isShowingFinalReveal
                ? 'animate-dice-final-reveal'
                : isRolling
                  ? 'animate-dice-roll'
                  : justLanded
                    ? 'animate-dice-land'
                    : ''
            }`}
            style={{
              width: 'var(--cube-size)',
              height: 'var(--cube-size)',
              transformStyle: 'preserve-3d',
              opacity: showCube ? 1 : isCurrentTurn ? 0.38 : 0.28,
            }}
          >
            <div
              className="relative w-full h-full transition-transform duration-[260ms] ease-out"
              style={{
                transformStyle: 'preserve-3d',
                transform: cubeTargetTransform,
              }}
            >
              <div
                className="absolute inset-[1px] rounded-[5px] bg-[#E2CCA0]"
                style={{ transform: 'translateZ(0)' }}
                aria-hidden="true"
              />
              <div
                className="absolute inset-[1px] rounded-[5px] bg-[#D8BE8C]"
                style={{ transform: 'rotateY(90deg)' }}
                aria-hidden="true"
              />
              <div
                className="absolute inset-[1px] rounded-[5px] bg-[#EAD6AF]"
                style={{ transform: 'rotateX(90deg)' }}
                aria-hidden="true"
              />

              <CubeFace
                value={1}
                transform="translateZ(var(--cube-half))"
                shade="linear-gradient(155deg, #FFFFFF 0%, #F5ECD6 65%, #E7D5AE 100%)"
                isHighlighted={isShowingFinalReveal && activeCubeFace === 1}
              />
              <CubeFace
                value={9}
                transform="rotateY(180deg) translateZ(var(--cube-half))"
                shade="linear-gradient(155deg, #FFFDF7 0%, #F0E4C8 65%, #DFC89B 100%)"
                isHighlighted={isShowingFinalReveal && activeCubeFace === 9}
              />
              <CubeFace
                value={2}
                transform="rotateY(90deg) translateZ(var(--cube-half))"
                shade="linear-gradient(155deg, #FAF3E3 0%, #ECE0C2 65%, #D9C194 100%)"
                isHighlighted={isShowingFinalReveal && activeCubeFace === 2}
              />
              <CubeFace
                value={5}
                transform="rotateY(-90deg) translateZ(var(--cube-half))"
                shade="linear-gradient(155deg, #FCF7EA 0%, #EFE4CA 65%, #DFC89D 100%)"
                isHighlighted={isShowingFinalReveal && activeCubeFace === 5}
              />
              <CubeFace
                value={3}
                transform="rotateX(90deg) translateZ(var(--cube-half))"
                shade="linear-gradient(155deg, #FFFFFF 0%, #F7EFE0 65%, #EAD8B3 100%)"
                isHighlighted={isShowingFinalReveal && activeCubeFace === 3}
              />
              <CubeFace
                value={2}
                transform="rotateX(-90deg) translateZ(var(--cube-half))"
                shade="linear-gradient(155deg, #EFE3C7 0%, #E1CFA9 65%, #CEB382 100%)"
                isHighlighted={false}
              />
            </div>
          </div>
        </div>

        {!showCube && (
          <span
            className={`pointer-events-none absolute inset-0 flex items-center justify-center font-dice text-[11px] sm:text-sm font-extrabold tracking-wide ${
              canRoll ? 'text-amber-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]' : 'text-slate-300/60'
            }`}
          >
            {canRoll ? strings.rollBtn : '·'}
          </span>
        )}

        {displayedValue !== null && (
          <span
            className="pointer-events-none absolute bottom-0.5 right-1 font-dice text-[10px] font-extrabold leading-none px-1 py-0.5 rounded bg-slate-950/85 border border-amber-300/60"
            style={{
              color: isShowingFinalReveal ? '#FEF08A' : '#FDE68A',
            }}
          >
            {displayedValue}
          </span>
        )}
      </button>
    );

    const labelBlock = (
      <div
        className={`max-w-[116px] sm:max-w-[165px] flex flex-col leading-tight ${
          isRightSide ? 'items-end text-right' : 'items-start text-left'
        }`}
      >
        <div className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-amber-50 whitespace-nowrap drop-shadow">
          <span className="truncate max-w-[78px] sm:max-w-[115px]">
            {playerTitle}
            {isYou ? (lang === 'hi' ? ' (आप)' : ' (You)') : ''}
          </span>
        </div>
        {statusCue && (
          <span
            className={`text-[10px] sm:text-[11px] font-extrabold truncate max-w-full ${
              connectionLost ? 'text-rose-300' : 'text-amber-300'
            }`}
          >
            {statusCue}
          </span>
        )}
      </div>
    );

    return (
      <div
        className={`absolute ${cornerPosClass} z-30 flex flex-col gap-0.5 pointer-events-none`}
        aria-live={isCurrentTurn ? 'polite' : 'off'}
      >
        {isBottomSide && labelBlock}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {isRightSide ? (
            <>
              {diceButton}
              {avatarCard}
            </>
          ) : (
            <>
              {avatarCard}
              {diceButton}
            </>
          )}
        </div>
        {!isBottomSide && labelBlock}
      </div>
    );
  }
);
