import React from 'react';
import {
  LanguageCode,
  PLAYERS_CONFIG,
  PlayerCount,
  getActivePlayerIndices,
} from '../config/gameConfig';
import { LOCALE_STRINGS } from '../config/i18n';

interface OpenScreenProps {
  lang: LanguageCode;
  playerCount: PlayerCount;
  playerNames: string[];
  onChangeLang: (lang: LanguageCode) => void;
  onChangePlayerCount: (count: PlayerCount) => void;
  onChangePlayerName: (index: number, name: string) => void;
  onOpenGame: () => void;
  onOpenFriendsOnline?: () => void;
  onOpenRandomOnline?: () => void;
}

function getStartHomeColor(row: number, col: number): string | null {
  if (row === 2 && col === 0) return '#DC2626'; // Red Left
  if (row === 0 && col === 2) return '#16A34A'; // Green Top
  if (row === 2 && col === 4) return '#EAB308'; // Yellow Right
  if (row === 4 && col === 2) return '#2563EB'; // Blue Bottom
  return null;
}

function isInnerSafe(row: number, col: number): boolean {
  return (
    (row === 2 && col === 1) ||
    (row === 1 && col === 2) ||
    (row === 2 && col === 3) ||
    (row === 3 && col === 2)
  );
}

const PLAYER_COUNT_OPTIONS: readonly PlayerCount[] = [2, 3, 4];

export const OpenScreen: React.FC<OpenScreenProps> = ({
  lang,
  playerCount,
  playerNames,
  onChangeLang,
  onChangePlayerCount,
  onChangePlayerName,
  onOpenGame,
  onOpenFriendsOnline,
  onOpenRandomOnline,
}) => {
  const strings = LOCALE_STRINGS[lang];
  const activeIndices = getActivePlayerIndices(playerCount);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-3 sm:p-5 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={strings.title}
    >
      <div className="w-full max-w-md landscape:max-w-2xl max-h-full overflow-y-auto bg-[#0C255C] border-2 border-amber-400 rounded-2xl p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.75)] flex flex-col landscape:flex-row items-center gap-4 sm:gap-6 text-amber-50">
        {/* Royal 5x5 Changa Po Board Emblem */}
        <div className="flex flex-col items-center gap-2.5 shrink-0">
          <div className="p-1.5 rounded-xl bg-[#46220D] border-2 border-amber-400 shadow-lg">
            <div
              className="w-20 h-20 sm:w-24 sm:h-24 bg-[#3E1E0B] p-[3px] rounded-md grid grid-cols-5 grid-rows-5 gap-[2px]"
              aria-hidden="true"
            >
              {Array.from({ length: 25 }).map((_, idx) => {
                const row = Math.floor(idx / 5);
                const col = idx % 5;
                const startColor = getStartHomeColor(row, col);
                const innerSafe = isInnerSafe(row, col);
                const isCenter = row === 2 && col === 2;

                return (
                  <div
                    key={idx}
                    className="relative flex items-center justify-center rounded-[2px]"
                    style={{
                      backgroundColor: startColor ?? (isCenter ? '#F59E0B' : '#FAF0D7'),
                    }}
                  >
                    {(startColor !== null || isCenter) && (
                      <svg className="w-full h-full" viewBox="0 0 20 20">
                        <line x1="2" y1="2" x2="18" y2="18" stroke="#291205" strokeWidth="1.8" />
                        <line x1="18" y1="2" x2="2" y2="18" stroke="#291205" strokeWidth="1.8" />
                        {isCenter && (
                          <circle
                            cx="10"
                            cy="10"
                            r="4"
                            fill="#FDE047"
                            stroke="#78350F"
                            strokeWidth="1.4"
                          />
                        )}
                      </svg>
                    )}
                    {innerSafe && (
                      <svg className="w-full h-full" viewBox="0 0 20 20">
                        <circle
                          cx="10"
                          cy="10"
                          r="6.2"
                          fill="none"
                          stroke="#4A2511"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx="10"
                          cy="10"
                          r="3.2"
                          fill="none"
                          stroke="#4A2511"
                          strokeWidth="1.3"
                        />
                        <circle cx="10" cy="10" r="1.3" fill="#4A2511" />
                      </svg>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-center">
            <h1 className="font-royal text-xl sm:text-2xl font-extrabold tracking-wide text-amber-300 drop-shadow">
              {strings.title}
            </h1>
            <p className="text-xs font-medium text-amber-100/80">{strings.subtitle}</p>
          </div>
        </div>

        {/* Language + 2/3/4 Player Selector + Names + Rules + Play */}
        <div className="flex-1 flex flex-col items-stretch gap-3 w-full">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-200 tracking-wide">
              {strings.playerCountLabel}
            </span>
            <div className="flex items-center gap-1 bg-blue-950/80 border border-amber-400/35 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-amber-400 text-slate-950 shadow-xs' : 'text-amber-100/80 hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('hi')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  lang === 'hi' ? 'bg-amber-400 text-slate-950 shadow-xs' : 'text-amber-100/80 hover:text-white'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>

          {/* 2 / 3 / 4 Players Selector */}
          <div className="grid grid-cols-3 gap-2">
            {PLAYER_COUNT_OPTIONS.map((count) => {
              const selected = playerCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => onChangePlayerCount(count)}
                  aria-pressed={selected}
                  className={`min-h-[42px] px-2 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-sm'
                      : 'bg-blue-950/70 text-amber-100 border-amber-400/30 hover:bg-blue-900/70'
                  }`}
                >
                  {strings.playerCountOption(count)}
                </button>
              );
            })}
          </div>

          {/* Active Player Name Inputs */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-amber-200 tracking-wide">
              {strings.playerNamesLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {activeIndices.map((idx) => {
                const player = PLAYERS_CONFIG[idx];
                const defaultLabel = lang === 'hi' ? player.labelHi : player.labelEn;
                return (
                  <label
                    key={player.id}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/35 bg-blue-950/65 focus-within:border-amber-300 focus-within:bg-blue-950 transition-colors"
                  >
                    <span
                      className="w-3 h-3 rounded-sm border border-amber-200/70 shrink-0"
                      style={{ backgroundColor: player.colors.primary }}
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      maxLength={14}
                      value={playerNames[idx] ?? ''}
                      onChange={(e) => onChangePlayerName(idx, e.target.value)}
                      placeholder={defaultLabel}
                      aria-label={defaultLabel}
                      className="w-full min-w-0 bg-transparent text-xs font-semibold text-amber-50 placeholder:text-amber-200/45 focus:outline-none"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <ul className="text-left text-[11px] sm:text-xs text-amber-100/85 space-y-1 border-y border-amber-400/25 py-2">
            {strings.rules.map((rule, i) => (
              <li key={i} className="leading-snug">
                {i + 1}. {rule}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={onOpenGame}
            className="w-full min-h-[48px] rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 border border-amber-200 font-extrabold text-base tracking-wide hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer shadow-lg"
          >
            {strings.openBtn}
          </button>

          {(onOpenFriendsOnline || onOpenRandomOnline) && (
            <div className="pt-1 border-t border-amber-400/20 flex flex-col gap-2">
              <span className="text-[11px] font-bold text-amber-200/85 tracking-wide">
                {lang === 'hi' ? 'ऑनलाइन मल्टीप्लेयर' : 'Online Multiplayer'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {onOpenFriendsOnline && (
                  <button
                    type="button"
                    onClick={onOpenFriendsOnline}
                    className="min-h-[44px] px-3 rounded-xl bg-blue-950/85 border-2 border-amber-400/75 text-amber-200 text-xs font-extrabold tracking-wide hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    PLAY WITH FRIENDS
                  </button>
                )}
                {onOpenRandomOnline && (
                  <button
                    type="button"
                    onClick={onOpenRandomOnline}
                    className="min-h-[44px] px-3 rounded-xl bg-blue-950/85 border-2 border-emerald-400/70 text-emerald-200 text-xs font-extrabold tracking-wide hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    PLAY WITH RANDOM PLAYERS
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
