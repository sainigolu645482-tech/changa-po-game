import React, { useState } from 'react';
import { Check, RotateCcw, Share2 } from 'lucide-react';
import { LanguageCode, PLAYERS_CONFIG } from '../config/gameConfig';
import { shareGameLink } from '../utils/shareGame';
import { soundFX } from '../utils/sound';
import { AnimalArtworkDefs, AnimalFigurine } from './AnimalArtwork';

interface VictoryOverlayProps {
  winnerIndex: number;
  playerNames?: string[];
  lang: LanguageCode;
  roomCode?: string | null;
  onPlayAgain: () => void;
}

interface ConfettiSpec {
  id: number;
  leftPct: number;
  widthPx: number;
  heightPx: number;
  drift: string;
  rot: string;
  dur: string;
  delay: string;
  color: string;
}

const CONFETTI_PIECES: readonly ConfettiSpec[] = [
  { id: 0, leftPct: 6, widthPx: 7, heightPx: 12, drift: '26px', rot: '520deg', dur: '3.6s', delay: '0s', color: '#FDE047' },
  { id: 1, leftPct: 12, widthPx: 6, heightPx: 10, drift: '-22px', rot: '-480deg', dur: '4.1s', delay: '0.4s', color: '#F59E0B' },
  { id: 2, leftPct: 18, widthPx: 8, heightPx: 11, drift: '30px', rot: '620deg', dur: '3.8s', delay: '0.9s', color: '#FFFBEB' },
  { id: 3, leftPct: 24, widthPx: 6, heightPx: 12, drift: '-18px', rot: '440deg', dur: '4.3s', delay: '0.2s', color: '#FACC15' },
  { id: 4, leftPct: 31, widthPx: 7, heightPx: 10, drift: '20px', rot: '-560deg', dur: '3.7s', delay: '1.1s', color: '#FBBF24' },
  { id: 5, leftPct: 39, widthPx: 6, heightPx: 11, drift: '-26px', rot: '500deg', dur: '4.0s', delay: '0.6s', color: '#FEF08A' },
  { id: 6, leftPct: 47, widthPx: 8, heightPx: 12, drift: '24px', rot: '-520deg', dur: '3.5s', delay: '0.15s', color: '#FDE047' },
  { id: 7, leftPct: 54, widthPx: 6, heightPx: 10, drift: '-20px', rot: '580deg', dur: '4.2s', delay: '0.8s', color: '#D97706' },
  { id: 8, leftPct: 61, widthPx: 7, heightPx: 12, drift: '28px', rot: '-460deg', dur: '3.9s', delay: '0.35s', color: '#FFFBEB' },
  { id: 9, leftPct: 68, widthPx: 6, heightPx: 11, drift: '-24px', rot: '540deg', dur: '4.4s', delay: '1.2s', color: '#FACC15' },
  { id: 10, leftPct: 75, widthPx: 8, heightPx: 10, drift: '22px', rot: '-600deg', dur: '3.6s', delay: '0.5s', color: '#F59E0B' },
  { id: 11, leftPct: 82, widthPx: 6, heightPx: 12, drift: '-28px', rot: '490deg', dur: '4.1s', delay: '0.95s', color: '#FEF08A' },
  { id: 12, leftPct: 89, widthPx: 7, heightPx: 11, drift: '18px', rot: '-530deg', dur: '3.7s', delay: '0.25s', color: '#FDE047' },
  { id: 13, leftPct: 94, widthPx: 6, heightPx: 10, drift: '-22px', rot: '510deg', dur: '4.0s', delay: '0.7s', color: '#FBBF24' },
];

const FIREWORKS = [
  { id: 'fw-left', posClass: 'top-[12%] left-[10%] sm:left-[20%]', delay: '0.15s', size: 112 },
  { id: 'fw-right', posClass: 'top-[15%] right-[10%] sm:right-[20%]', delay: '0.75s', size: 124 },
  { id: 'fw-bottom', posClass: 'bottom-[12%] left-[18%] sm:left-[28%]', delay: '1.25s', size: 96 },
] as const;

const CHARACTER_VICTORY_META: Record<
  number,
  { animClass: string; kingdomEn: string; kingdomHi: string; cheer: string }
> = {
  0: {
    animClass: 'victory-lion-trophy',
    kingdomEn: 'Royal Lion',
    kingdomHi: 'शाही शेर',
    cheer: 'Royal Lion lifts the Golden Trophy!',
  },
  1: {
    animClass: 'victory-tiger-pounce',
    kingdomEn: 'Royal Tiger',
    kingdomHi: 'शाही बाघ',
    cheer: 'Royal Tiger leaps in victory!',
  },
  2: {
    animClass: 'victory-horse-rear',
    kingdomEn: 'White Horse',
    kingdomHi: 'सफेद घोड़ा',
    cheer: 'White Horse gallops to glory!',
  },
  3: {
    animClass: 'victory-elephant-trumpet',
    kingdomEn: 'Royal Elephant',
    kingdomHi: 'शाही हाथी',
    cheer: 'Royal Elephant trumpets the win!',
  },
};

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  winnerIndex,
  playerNames,
  lang,
  roomCode,
  onPlayAgain,
}) => {
  const winner = PLAYERS_CONFIG[winnerIndex] ?? PLAYERS_CONFIG[0];
  const custom = playerNames?.[winnerIndex]?.trim();
  const winnerName = custom || (lang === 'hi' ? winner.labelHi : winner.labelEn);
  const meta = CHARACTER_VICTORY_META[winnerIndex] ?? CHARACTER_VICTORY_META[0];
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'copied' | 'shared'>('idle');

  const handleShareToFriend = async () => {
    soundFX.playButtonClick();
    const res = await shareGameLink({
      winnerName,
      roomCode: roomCode ?? undefined,
    });
    if (res === 'copied') {
      setShareFeedback('copied');
      window.setTimeout(() => setShareFeedback('idle'), 2400);
    } else if (res === 'shared') {
      setShareFeedback('shared');
      window.setTimeout(() => setShareFeedback('idle'), 2400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/88 flex items-center justify-center p-4 overflow-hidden victory-backdrop-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-title"
    >
      {/* Fireworks & Confetti Layer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {FIREWORKS.map((fw) => (
          <svg
            key={fw.id}
            viewBox="0 0 120 120"
            width={fw.size}
            height={fw.size}
            className={`absolute ${fw.posClass} victory-firework-burst`}
            style={{ '--fw-delay': fw.delay } as React.CSSProperties}
          >
            <g stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round">
              <line x1="60" y1="8" x2="60" y2="26" />
              <line x1="60" y1="94" x2="60" y2="112" />
              <line x1="8" y1="60" x2="26" y2="60" />
              <line x1="94" y1="60" x2="112" y2="60" />
              <line x1="23" y1="23" x2="36" y2="36" />
              <line x1="84" y1="84" x2="97" y2="97" />
              <line x1="97" y1="23" x2="84" y2="36" />
              <line x1="36" y1="84" x2="23" y2="97" />
            </g>
            <circle cx="60" cy="60" r="18" fill="none" stroke="#FEF08A" strokeWidth="1.5" strokeDasharray="3 5" />
          </svg>
        ))}

        {CONFETTI_PIECES.map((piece) => (
          <span
            key={piece.id}
            className="victory-confetti-piece absolute -top-4 rounded-[2px]"
            style={
              {
                left: `${piece.leftPct}%`,
                width: `${piece.widthPx}px`,
                height: `${piece.heightPx}px`,
                backgroundColor: piece.id % 4 === 0 ? winner.colors.primary : piece.color,
                '--cf-drift': piece.drift,
                '--cf-rot': piece.rot,
                '--cf-dur': piece.dur,
                '--cf-delay': piece.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Victory Celebration Card */}
      <div className="relative z-10 w-full max-w-xs sm:max-w-sm max-h-full overflow-y-auto bg-[#0C255C] border-2 border-amber-400 rounded-2xl p-5 sm:p-6 shadow-[0_22px_58px_rgba(0,0,0,0.88),0_0_46px_rgba(250,204,21,0.28)] flex flex-col items-center text-center gap-3.5 text-amber-50 victory-card-enter">
        {/* Character-Specific Animated Winner Stage */}
        <div className="relative flex items-center justify-center pt-1">
          <div
            className="victory-trophy-aura pointer-events-none absolute w-32 h-32 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(253, 224, 71, 0.58) 0%, rgba(245, 158, 11, 0.16) 55%, rgba(0, 0, 0, 0) 75%)',
            }}
            aria-hidden="true"
          />
          <div
            className="relative w-28 h-28 rounded-2xl border-2 border-amber-300 flex items-center justify-center shadow-[0_10px_28px_rgba(0,0,0,0.6),0_0_24px_rgba(253,224,71,0.45)] overflow-visible"
            style={{
              background: `radial-gradient(circle at 50% 35%, ${winner.colors.primary}dd 0%, #07173D 92%)`,
            }}
          >
            <svg
              viewBox="-26 -42 52 58"
              className={`w-24 h-24 overflow-visible ${meta.animClass}`}
              aria-hidden="true"
            >
              <defs>
                <AnimalArtworkDefs idPrefix="victory-" />
              </defs>

              {/* Sparkles around celebrating character */}
              <g fill="#FEF08A" opacity="0.9">
                <circle cx="-18" cy="-26" r="1.4" />
                <circle cx="19" cy="-24" r="1.6" />
                <circle cx="0" cy="-37" r="1.5" />
              </g>

              {/* Winning Character Figurine */}
              <g transform="translate(0, 2) scale(1.06)">
                <AnimalFigurine playerIndex={winnerIndex} idPrefix="victory-" />
              </g>

              {/* Royal Lion Winner: Raised Golden Trophy right alongside/above paw */}
              {winnerIndex === 0 && (
                <g transform="translate(15, -14) rotate(10) scale(0.42)">
                  <path
                    d="M-14 -12 C-24 -12 -24 2 -12 4 M14 -12 C24 -12 24 2 12 4"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M-15 -18 L15 -18 L13 -2 C12 8 6 12 0 12 C-6 12 -12 8 -13 -2 Z"
                    fill="url(#victory-trophyGoldGrad)"
                    stroke="#78350F"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <rect
                    x="-4"
                    y="12"
                    width="8"
                    height="8"
                    fill="url(#victory-trophyGoldGrad)"
                    stroke="#78350F"
                    strokeWidth="2"
                  />
                  <rect x="-12" y="19" width="24" height="6" rx="2" fill="#92400E" stroke="#451A03" strokeWidth="2" />
                </g>
              )}

              {/* Elephant Winner: Celebratory water/confetti spray from trunk */}
              {winnerIndex === 3 && (
                <g fill="#FEF08A" opacity="0.92">
                  <circle cx="13" cy="-16" r="1.7" />
                  <circle cx="16.5" cy="-21" r="1.4" />
                  <circle cx="11" cy="-23" r="1.2" />
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* Bold Victory Banner & Winner Identity */}
        <div className="space-y-1">
          <h2
            id="victory-title"
            className="font-royal intro-title-3d-fill text-2xl sm:text-[26px] font-black tracking-[0.08em] drop-shadow-[0_0_16px_rgba(250,204,21,0.6)]"
          >
            TU JEET GAYA!
          </h2>
          <div className="flex items-center justify-center gap-2 pt-0.5">
            <span
              className="w-3.5 h-3.5 rounded-sm border border-amber-200 shrink-0 shadow-xs"
              style={{ backgroundColor: winner.colors.primary }}
              aria-hidden="true"
            />
            <span className="font-royal text-lg font-extrabold text-amber-200">
              {winnerName}
            </span>
            <span className="text-xs font-bold text-amber-300/85">
              ({lang === 'hi' ? meta.kingdomHi : meta.kingdomEn})
            </span>
          </div>
          <p className="text-xs text-amber-100/85">{meta.cheer}</p>
        </div>

        {/* Two Functional Action Buttons: DOBARA KHELO & DOST KO BHEJO */}
        <div className="w-full flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              soundFX.playButtonClick();
              onPlayAgain();
            }}
            className="w-full min-h-[48px] rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer shadow-lg hover:brightness-105"
          >
            <RotateCcw className="w-4 h-4" />
            DOBARA KHELO
          </button>

          <button
            type="button"
            onClick={() => void handleShareToFriend()}
            className="w-full min-h-[46px] rounded-xl bg-blue-950/90 border-2 border-amber-400/65 text-amber-100 font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer hover:bg-blue-900"
          >
            {shareFeedback === 'copied' || shareFeedback === 'shared' ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                {shareFeedback === 'copied' ? 'LINK COPIED!' : 'SHARED!'}
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-amber-300" />
                DOST KO BHEJO
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
