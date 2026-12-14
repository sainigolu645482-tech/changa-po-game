import React, { useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Info,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundFX } from '../utils/sound';
import { ChangaPoMiniLogo } from './AnimalArtwork';

interface PauseOverlayProps {
  soundEnabled: boolean;
  volume: number;
  onToggleSound: () => void;
  onChangeVolume: (vol: number) => void;
  onClose: () => void;
}

type MenuSection = 'main' | 'sound' | 'rules' | 'about';

const CONCISE_RULES: readonly string[] = [
  'Dice values are 1, 2, 3, 5, and 9: Roll 1 or 5 to release a token from its colored X Home; rolling 5 or 9 grants 1 bonus turn.',
  'Landing on an opponent outside the 8 Safe Zones (4 outer X + 4 inner ◎) sends them back to Home and earns +1 bonus turn.',
  'Exact roll is required to enter the Center Trophy X (overshoots loop clockwise inside). First player to finish all 4 tokens wins!',
];

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  soundEnabled,
  volume,
  onToggleSound,
  onChangeVolume,
  onClose,
}) => {
  const [section, setSection] = useState<MenuSection>('main');

  const navigate = (next: MenuSection) => {
    soundFX.playButtonClick();
    setSection(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/82 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-menu-title"
    >
      <div className="w-full max-w-sm bg-[#0C255C] border-2 border-amber-400 rounded-2xl p-5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] flex flex-col gap-4 text-amber-50">
        {/* Menu Header */}
        <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            {section !== 'main' && (
              <button
                type="button"
                onClick={() => navigate('main')}
                aria-label="Back to menu"
                className="min-w-[34px] min-h-[34px] rounded-lg bg-blue-950/80 border border-amber-400/35 text-amber-200 flex items-center justify-center hover:bg-blue-900 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <h2 id="game-menu-title" className="font-royal text-lg font-extrabold text-amber-300 truncate">
              {section === 'main'
                ? 'GAME MENU'
                : section === 'sound'
                  ? 'SOUND'
                  : section === 'rules'
                    ? 'GAME RULES'
                    : 'ABOUT THIS GAME'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFX.playButtonClick();
              onClose();
            }}
            aria-label="Close menu"
            className="min-w-[36px] min-h-[36px] rounded-xl bg-blue-950/80 border border-amber-400/40 text-amber-200 flex items-center justify-center hover:bg-blue-900 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 3-Option Menu */}
        {section === 'main' && (
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => navigate('sound')}
              className="w-full min-h-[50px] px-4 rounded-xl bg-blue-950/85 border border-amber-400/45 text-amber-50 font-extrabold text-sm flex items-center justify-between hover:bg-blue-900 active:scale-[0.99] transition-[background-color,transform] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-amber-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-amber-300/60" />
                )}
                Sound
              </span>
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                {soundEnabled ? `ON · ${Math.round(volume * 100)}%` : 'OFF'}
                <ChevronRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('rules')}
              className="w-full min-h-[50px] px-4 rounded-xl bg-blue-950/85 border border-amber-400/45 text-amber-50 font-extrabold text-sm flex items-center justify-between hover:bg-blue-900 active:scale-[0.99] transition-[background-color,transform] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-amber-300" />
                Game Rules
              </span>
              <ChevronRight className="w-4 h-4 text-amber-300" />
            </button>

            <button
              type="button"
              onClick={() => navigate('about')}
              className="w-full min-h-[50px] px-4 rounded-xl bg-blue-950/85 border border-amber-400/45 text-amber-50 font-extrabold text-sm flex items-center justify-between hover:bg-blue-900 active:scale-[0.99] transition-[background-color,transform] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Info className="w-4 h-4 text-amber-300" />
                About This Game
              </span>
              <ChevronRight className="w-4 h-4 text-amber-300" />
            </button>
          </div>
        )}

        {/* Option 1: Sound Controls (ON/OFF + Volume Slider) */}
        {section === 'sound' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-blue-950/75 border border-amber-400/30 p-3.5">
              <div className="flex items-center gap-2.5">
                {soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-amber-300" />
                ) : (
                  <VolumeX className="w-5 h-5 text-amber-300/60" />
                )}
                <span className="text-sm font-bold text-amber-50">Game Sound</span>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={soundEnabled}
                className={`min-h-[38px] min-w-[70px] px-3.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-slate-900 text-amber-200/65 border border-amber-400/30'
                }`}
              >
                {soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="rounded-xl bg-blue-950/75 border border-amber-400/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-amber-100">
                <span>Volume</span>
                <span className="font-dice tabular-nums text-amber-300 text-sm">
                  {Math.round(volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                aria-label="Volume"
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => navigate('main')}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 font-extrabold text-sm hover:brightness-105 cursor-pointer"
            >
              Done
            </button>
          </div>
        )}

        {/* Option 2: Game Rules (3 concise points + Close) */}
        {section === 'rules' && (
          <div className="space-y-4">
            <ol className="space-y-2.5 text-left text-xs text-amber-100/95 leading-relaxed">
              {CONCISE_RULES.map((rule, idx) => (
                <li
                  key={idx}
                  className="rounded-xl bg-blue-950/75 border border-amber-400/25 p-3 flex items-start gap-2.5"
                >
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                onClose();
              }}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 font-extrabold text-sm hover:brightness-105 cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* Option 3: About This Game */}
        {section === 'about' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-blue-950/80 border border-amber-400/35 p-4 space-y-3">
              <div className="flex items-center gap-3 pb-2.5 border-b border-amber-400/20">
                <ChangaPoMiniLogo size={34} />
                <div className="text-left">
                  <h3 className="font-royal text-base font-extrabold text-amber-300">Changa Po</h3>
                  <p className="text-[11px] text-amber-100/80">Traditional Indian Board Game</p>
                </div>
              </div>

              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs text-left">
                <dt className="font-bold text-amber-200/75">Game Name:</dt>
                <dd className="font-bold text-amber-50">Changa Po</dd>

                <dt className="font-bold text-amber-200/75">Version:</dt>
                <dd className="font-dice font-bold text-amber-50">1.0</dd>

                <dt className="font-bold text-amber-200/75">Game Type:</dt>
                <dd className="font-semibold text-amber-50">Traditional Indian Board Game</dd>

                <dt className="font-bold text-amber-200/75">Players:</dt>
                <dd className="font-semibold text-amber-50">2–4 Players</dd>

                <dt className="font-bold text-amber-200/75">Developed By:</dt>
                <dd className="font-bold text-amber-200">Govind Saini</dd>

                <dt className="font-bold text-amber-200/75">Email:</dt>
                <dd className="font-mono text-[11px] text-amber-200 break-all">
                  sainigolu645482@gmail.com
                </dd>
              </dl>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                onClose();
              }}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 font-extrabold text-sm hover:brightness-105 cursor-pointer"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
