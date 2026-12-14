import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, ChevronRight } from 'lucide-react';
import { soundFX } from '../utils/sound';

interface IntroScreenProps {
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onComplete: () => void;
}

interface ParticleSpec {
  id: number;
  leftPct: number;
  topPct: number;
  sizePx: number;
  driftX: string;
  duration: string;
  delay: string;
}

const GOLDEN_PARTICLES: readonly ParticleSpec[] = [
  { id: 0, leftPct: 8, topPct: 78, sizePx: 4, driftX: '14px', duration: '5.2s', delay: '0.2s' },
  { id: 1, leftPct: 16, topPct: 42, sizePx: 3, driftX: '-10px', duration: '6.1s', delay: '0.7s' },
  { id: 2, leftPct: 24, topPct: 86, sizePx: 5, driftX: '18px', duration: '4.8s', delay: '0.4s' },
  { id: 3, leftPct: 31, topPct: 28, sizePx: 3, driftX: '8px', duration: '5.9s', delay: '1.1s' },
  { id: 4, leftPct: 38, topPct: 74, sizePx: 4, driftX: '-14px', duration: '5.4s', delay: '0.3s' },
  { id: 5, leftPct: 47, topPct: 88, sizePx: 6, driftX: '10px', duration: '4.6s', delay: '0.9s' },
  { id: 6, leftPct: 54, topPct: 22, sizePx: 3, driftX: '-12px', duration: '6.3s', delay: '0.5s' },
  { id: 7, leftPct: 62, topPct: 79, sizePx: 4, driftX: '16px', duration: '5.0s', delay: '1.3s' },
  { id: 8, leftPct: 71, topPct: 35, sizePx: 5, driftX: '-16px', duration: '5.7s', delay: '0.6s' },
  { id: 9, leftPct: 79, topPct: 84, sizePx: 4, driftX: '12px', duration: '4.9s', delay: '0.2s' },
  { id: 10, leftPct: 87, topPct: 52, sizePx: 3, driftX: '-8px', duration: '6.0s', delay: '1.0s' },
  { id: 11, leftPct: 92, topPct: 76, sizePx: 5, driftX: '-14px', duration: '5.1s', delay: '0.8s' },
  { id: 12, leftPct: 13, topPct: 64, sizePx: 3, driftX: '11px', duration: '5.6s', delay: '1.4s' },
  { id: 13, leftPct: 68, topPct: 62, sizePx: 3, driftX: '9px', duration: '5.8s', delay: '0.35s' },
];

const INTRO_PAWNS = [
  {
    id: 'red',
    label: 'Red token',
    light: '#FCA5A5',
    main: '#DC2626',
    mid: '#B91C1C',
    dark: '#7F1D1D',
    stroke: '#450A0A',
    posClass: '-top-2 -left-1 sm:top-0 sm:left-3 md:left-6',
    enterX: '-52px',
    enterY: '-36px',
    enterRot: '-24deg',
    enterDelay: '380ms',
    floatDelay: '1.1s',
  },
  {
    id: 'green',
    label: 'Green token',
    light: '#86EFAC',
    main: '#16A34A',
    mid: '#15803D',
    dark: '#14532D',
    stroke: '#052E16',
    posClass: '-top-2 -right-1 sm:top-0 sm:right-3 md:right-6',
    enterX: '52px',
    enterY: '-36px',
    enterRot: '24deg',
    enterDelay: '500ms',
    floatDelay: '1.4s',
  },
  {
    id: 'blue',
    label: 'Blue token',
    light: '#93C5FD',
    main: '#2563EB',
    mid: '#1D4ED8',
    dark: '#1E3A8A',
    stroke: '#0F172A',
    posClass: 'bottom-14 -left-1 sm:bottom-16 sm:left-3 md:left-6 landscape:bottom-10',
    enterX: '-52px',
    enterY: '36px',
    enterRot: '20deg',
    enterDelay: '620ms',
    floatDelay: '1.7s',
  },
  {
    id: 'yellow',
    label: 'Yellow token',
    light: '#FEF08A',
    main: '#EAB308',
    mid: '#CA8A04',
    dark: '#854D0E',
    stroke: '#422006',
    posClass: 'bottom-14 -right-1 sm:bottom-16 sm:right-3 md:right-6 landscape:bottom-10',
    enterX: '52px',
    enterY: '36px',
    enterRot: '-20deg',
    enterDelay: '740ms',
    floatDelay: '2.0s',
  },
] as const;

const FACE_PIPS: Record<number, { color: string; coords: [number, number][] }> = {
  1: { color: '#DC2626', coords: [[50, 50]] },
  2: {
    color: '#1E293B',
    coords: [
      [28, 28],
      [72, 72],
    ],
  },
  3: {
    color: '#1E293B',
    coords: [
      [26, 26],
      [50, 50],
      [74, 74],
    ],
  },
  5: {
    color: '#B45309',
    coords: [
      [26, 26],
      [74, 26],
      [50, 50],
      [26, 74],
      [74, 74],
    ],
  },
  9: {
    color: '#B45309',
    coords: [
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
  },
};

function DiceFace({ value, transform }: { value: number; transform: string }) {
  const spec = FACE_PIPS[value] ?? FACE_PIPS[5];
  return (
    <div
      className="absolute inset-0 rounded-[12px] border border-amber-700/75 flex items-center justify-center"
      style={{
        transform,
        backfaceVisibility: 'visible',
        background: 'linear-gradient(155deg, #FFFFFF 0%, #F7EFE0 55%, #EAD7B0 100%)',
        boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.9), inset 0 -3px 6px rgba(146,64,14,0.22)',
      }}
    >
      <svg viewBox="0 0 100 100" className="w-[82%] h-[82%]" aria-hidden="true">
        {spec.coords.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 14 : value === 9 ? 7.8 : 10}
            fill={spec.color}
          />
        ))}
      </svg>
    </div>
  );
}

export const IntroScreen: React.FC<IntroScreenProps> = ({
  sfxEnabled,
  onToggleSfx,
  onComplete,
}) => {
  const [isPressingStart, setIsPressingStart] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [diceSpinBoost, setDiceSpinBoost] = useState(0);
  const closingRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const rollCue = window.setTimeout(() => {
      soundFX.playDiceRoll();
    }, 820);
    const landCue = window.setTimeout(() => {
      soundFX.playDiceLand(false);
    }, 1720);

    timersRef.current.push(rollCue, landCue);
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

  const triggerExit = useCallback(
    (withStartButtonPress: boolean) => {
      if (closingRef.current) return;
      closingRef.current = true;

      if (withStartButtonPress) {
        soundFX.playButtonClick();
        soundFX.playFinish();
        setIsPressingStart(true);

        const exitTimer = window.setTimeout(() => {
          setIsExiting(true);
          const doneTimer = window.setTimeout(() => {
            onComplete();
          }, 340);
          timersRef.current.push(doneTimer);
        }, 140);
        timersRef.current.push(exitTimer);
      } else {
        soundFX.playButtonClick();
        setIsExiting(true);
        const doneTimer = window.setTimeout(() => {
          onComplete();
        }, 280);
        timersRef.current.push(doneTimer);
      }
    },
    [onComplete]
  );

  const handleTapDice = useCallback(() => {
    if (closingRef.current) return;
    soundFX.playDiceRoll();
    setDiceSpinBoost((prev) => prev + 360);
    const landTimer = window.setTimeout(() => {
      soundFX.playDiceLand(true);
    }, 360);
    timersRef.current.push(landTimer);
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 p-2.5 sm:p-3.5 royal-gold-frame overflow-hidden select-none intro-backdrop-enter transition-all duration-[350ms] ease-out ${
        isExiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Changa Po opening screen"
    >
      {/* Ornate Inner Gold Frame Accent */}
      <div
        className="pointer-events-none absolute inset-0 z-10 border-[3px] border-amber-200/35"
        aria-hidden="true"
      />

      {/* Royal Dark-Blue Damask Backdrop */}
      <div className="relative w-full h-full royal-damask-bg rounded-md overflow-hidden flex flex-col justify-between shadow-[inset_0_0_36px_rgba(0,0,0,0.8)]">
        {/* Inner Filigree Gold Border & Corner Brackets */}
        <div
          className="pointer-events-none absolute inset-2 sm:inset-3 rounded-lg border border-amber-300/35"
          aria-hidden="true"
        >
          <span className="absolute -top-0.5 -left-0.5 w-4 h-4 border-t-2 border-l-2 border-amber-300 rounded-tl-sm" />
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 border-t-2 border-r-2 border-amber-300 rounded-tr-sm" />
          <span className="absolute -bottom-0.5 -left-0.5 w-4 h-4 border-b-2 border-l-2 border-amber-300 rounded-bl-sm" />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 border-b-2 border-r-2 border-amber-300 rounded-br-sm" />
        </div>

        {/* Cinematic Golden Spotlight & Ambient Rays */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(125vw,760px)] h-[min(125vw,760px)] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(250, 204, 21, 0.2) 0%, rgba(217, 119, 6, 0.08) 38%, rgba(10, 37, 99, 0) 70%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 w-[min(140vw,860px)] h-[min(140vw,860px)] rounded-full intro-rays"
          style={{
            background:
              'repeating-conic-gradient(from 0deg, rgba(253, 224, 71, 0.055) 0deg 10deg, transparent 10deg 26deg)',
            maskImage: 'radial-gradient(circle, rgba(0,0,0,0.85) 0%, transparent 66%)',
            WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,0.85) 0%, transparent 66%)',
          }}
          aria-hidden="true"
        />

        {/* Floating Golden Particles */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {GOLDEN_PARTICLES.map((p) => (
            <span
              key={p.id}
              className="intro-particle absolute rounded-full"
              style={
                {
                  left: `${p.leftPct}%`,
                  top: `${p.topPct}%`,
                  width: `${p.sizePx}px`,
                  height: `${p.sizePx}px`,
                  background:
                    'radial-gradient(circle, #FFFBEB 0%, #FDE047 45%, rgba(245, 158, 11, 0) 100%)',
                  boxShadow: '0 0 8px rgba(253, 224, 71, 0.75)',
                  '--drift-x': p.driftX,
                  '--dur': p.duration,
                  '--delay': p.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Top Utility Controls: Sound Toggle (BGM stays OFF) & Skip Intro */}
        <div className="relative z-20 flex items-center justify-between px-4 pt-3.5 sm:px-6 sm:pt-5">
          <button
            type="button"
            onClick={() => {
              onToggleSfx();
            }}
            aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="min-h-[44px] px-3.5 rounded-xl bg-blue-950/75 border border-amber-400/55 text-amber-100 hover:bg-blue-900/90 hover:border-amber-300 active:scale-95 transition-all cursor-pointer flex items-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 shadow-md focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            {sfxEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-amber-200/70" />}
            <span>{sfxEnabled ? 'Sound On' : 'Sound Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => triggerExit(false)}
            className="min-h-[44px] px-3.5 rounded-xl bg-blue-950/75 border border-amber-400/55 text-amber-100 hover:bg-blue-900/90 hover:border-amber-300 active:scale-95 transition-all cursor-pointer flex items-center gap-1 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 shadow-md focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <span>Skip Intro</span>
            <ChevronRight className="w-4 h-4 text-amber-300" aria-hidden="true" />
          </button>
        </div>

        {/* Centerpiece Cinematic Stage */}
        <div className="relative z-20 flex-1 flex items-center justify-center px-4 pb-4 sm:pb-6">
          <div className="relative w-full max-w-[540px] flex flex-col items-center justify-center gap-3 sm:gap-5 landscape:gap-2.5 md:landscape:gap-5 py-4 sm:py-6">
            {/* Four Animated Glossy Tokens Framing the Title */}
            {INTRO_PAWNS.map((pawn) => (
              <div
                key={pawn.id}
                className={`pointer-events-none absolute ${pawn.posClass}`}
                aria-hidden="true"
              >
                <div
                  className="intro-token-enter"
                  style={
                    {
                      '--enter-x': pawn.enterX,
                      '--enter-y': pawn.enterY,
                      '--enter-rot': pawn.enterRot,
                      '--enter-delay': pawn.enterDelay,
                    } as React.CSSProperties
                  }
                >
                  <div
                    className="intro-token-float"
                    style={{ '--float-delay': pawn.floatDelay } as React.CSSProperties}
                  >
                    <svg
                      viewBox="-22 -34 44 54"
                      className="w-10 h-12 sm:w-12 sm:h-14 md:w-14 md:h-16 landscape:w-9 landscape:h-11 md:landscape:w-14 md:landscape:h-16 drop-shadow-[0_8px_12px_rgba(0,0,0,0.55)]"
                    >
                      <defs>
                        <linearGradient id={`introPawn-${pawn.id}`} x1="0.15" y1="0" x2="0.9" y2="1">
                          <stop offset="0%" stopColor={pawn.light} />
                          <stop offset="35%" stopColor={pawn.main} />
                          <stop offset="80%" stopColor={pawn.mid} />
                          <stop offset="100%" stopColor={pawn.dark} />
                        </linearGradient>
                      </defs>
                      <ellipse cx="0" cy="12" rx="14" ry="5.5" fill="rgba(0,0,0,0.42)" />
                      <ellipse cx="0" cy="9" rx="12.5" ry="5" fill={pawn.dark} stroke={pawn.stroke} strokeWidth="1.6" />
                      <path
                        d="M-11.5 8 C-10.5 0 -6.5 -6 -4.5 -12 L4.5 -12 C6.5 -6 10.5 0 11.5 8 C7 11 -7 11 -11.5 8 Z"
                        fill={`url(#introPawn-${pawn.id})`}
                        stroke={pawn.stroke}
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                      <ellipse cx="0" cy="-12.5" rx="6.6" ry="2.5" fill={pawn.light} stroke={pawn.stroke} strokeWidth="1.4" />
                      <circle cx="0" cy="-20.5" r="8.4" fill={`url(#introPawn-${pawn.id})`} stroke={pawn.stroke} strokeWidth="1.6" />
                      <ellipse
                        cx="-2.8"
                        cy="-23.2"
                        rx="2.8"
                        ry="2"
                        transform="rotate(-25 -2.8 -23.2)"
                        fill="#FFFFFF"
                        opacity="0.8"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            ))}

            {/* 3D CSS Dice Rolling Into Center */}
            <div className="relative flex flex-col items-center justify-center mb-1 sm:mb-2">
              <div
                onClick={handleTapDice}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleTapDice();
                  }
                }}
                aria-label="Roll showcase dice"
                className="intro-dice-scene cursor-pointer p-2 [--dice-size:58px] [--dice-half:29px] sm:[--dice-size:70px] sm:[--dice-half:35px] landscape:[--dice-size:52px] landscape:[--dice-half:26px] md:landscape:[--dice-size:70px] md:landscape:[--dice-half:35px] focus-visible:outline-2 focus-visible:outline-amber-300 rounded-xl"
              >
                <div
                  className="transition-transform duration-500 ease-out"
                  style={{
                    transform: `rotateY(${diceSpinBoost}deg) rotateX(${diceSpinBoost ? 180 : 0}deg)`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <div
                    className="intro-dice-cube relative"
                    style={{
                      width: 'var(--dice-size)',
                      height: 'var(--dice-size)',
                    }}
                  >
                    <DiceFace value={5} transform="translateZ(var(--dice-half))" />
                    <DiceFace value={1} transform="rotateY(180deg) translateZ(var(--dice-half))" />
                    <DiceFace value={2} transform="rotateY(90deg) translateZ(var(--dice-half))" />
                    <DiceFace value={9} transform="rotateY(-90deg) translateZ(var(--dice-half))" />
                    <DiceFace value={3} transform="rotateX(90deg) translateZ(var(--dice-half))" />
                    <DiceFace value={2} transform="rotateX(-90deg) translateZ(var(--dice-half))" />
                  </div>
                </div>
              </div>
              <div
                className="intro-dice-shadow w-14 sm:w-16 h-3 rounded-full bg-black/65 blur-[3px] -mt-0.5"
                aria-hidden="true"
              />
            </div>

            {/* 3D Golden CHANGA PO Title + Shine Sweep */}
            <div className="intro-title-enter relative flex flex-col items-center text-center">
              <div className="relative overflow-hidden px-3 py-1">
                {/* Extruded 3D Shadow Layer */}
                <span
                  aria-hidden="true"
                  className="font-royal intro-title-3d-depth block font-extrabold tracking-[0.08em] leading-none whitespace-nowrap select-none text-[clamp(2.15rem,8vw,4.5rem)] landscape:text-[clamp(1.95rem,5.8vw,4.1rem)]"
                >
                  CHANGA PO
                </span>
                {/* Metallic Gold Face Layer */}
                <h1 className="font-royal intro-title-3d-fill absolute inset-0 px-3 py-1 font-extrabold tracking-[0.08em] leading-none whitespace-nowrap text-[clamp(2.15rem,8vw,4.5rem)] landscape:text-[clamp(1.95rem,5.8vw,4.1rem)]">
                  CHANGA PO
                </h1>
                {/* Sweeping Light Shine */}
                <span
                  aria-hidden="true"
                  className="intro-title-shine pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-50/75 to-transparent mix-blend-screen"
                />
              </div>

              {/* Tagline */}
              <div className="intro-tagline-enter mt-1.5 sm:mt-2 flex items-center gap-3">
                <span className="h-[1px] w-7 sm:w-12 bg-gradient-to-r from-transparent to-amber-300/80" aria-hidden="true" />
                <p className="text-[11px] sm:text-sm font-bold tracking-[0.34em] text-amber-200 whitespace-nowrap drop-shadow">
                  APNA DESI LUDO
                </p>
                <span className="h-[1px] w-7 sm:w-12 bg-gradient-to-l from-transparent to-amber-300/80" aria-hidden="true" />
              </div>
            </div>

            {/* Glowing Golden START GAME Button */}
            <div className="intro-cta-enter mt-1 sm:mt-3">
              <div className="intro-cta-glow">
                <button
                  type="button"
                  onClick={() => triggerExit(true)}
                  className={`relative overflow-hidden min-h-[50px] sm:min-h-[56px] px-10 sm:px-14 rounded-xl bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 text-[#2A1205] border-2 border-amber-100 font-extrabold text-base sm:text-lg tracking-[0.14em] whitespace-nowrap cursor-pointer transition-transform duration-150 ease-out hover:brightness-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-200 shadow-[inset_0_2px_3px_rgba(255,255,255,0.8),inset_0_-3px_5px_rgba(120,53,15,0.45)] ${
                    isPressingStart ? 'scale-[0.92] brightness-110' : 'scale-100'
                  }`}
                >
                  <span className="relative z-10">START GAME</span>
                  <span
                    aria-hidden="true"
                    className="intro-btn-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                  />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Quiet Bottom Spacer for Vertical Balance */}
        <div className="h-3 sm:h-4 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
};
