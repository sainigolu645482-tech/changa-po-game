import React from 'react';
import { LanguageCode, PlayerConfig } from '../config/gameConfig';
import { LOCALE_STRINGS } from '../config/i18n';
import { TurnPhase } from '../engine/gameEngine';

interface PlayerControlBarProps {
  player: PlayerConfig;
  customName?: string;
  lang: LanguageCode;
  isCurrentTurn: boolean;
  isPaused?: boolean;
  turnPhase: TurnPhase;
  lastRoll: number | null;
  rollingDisplayNumber: number | null;
  bonusKey: 'cut' | 'goal' | 'roll' | null;
  bonusValue: number | null;
  onRoll: () => void;
}

export const PlayerControlBar: React.FC<PlayerControlBarProps> = ({
  player,
  customName,
  lang,
  isCurrentTurn,
  isPaused = false,
  turnPhase,
  lastRoll,
  rollingDisplayNumber,
  bonusKey,
  bonusValue,
  onRoll,
}) => {
  const strings = LOCALE_STRINGS[lang];
  const isVerticalSide = player.side === 'left' || player.side === 'right';
  const canRoll = isCurrentTurn && !isPaused && turnPhase === 'IDLE_TO_ROLL';
  const isRollingThisPlayer = isCurrentTurn && turnPhase === 'ROLLING';

  const visibleDiceNumber = isRollingThisPlayer ? rollingDisplayNumber : lastRoll;
  const trimmedName = customName?.trim();
  const playerTitle = trimmedName || (lang === 'hi' ? player.labelHi : player.labelEn);

  let cueText = lang === 'hi' ? player.colors.nameHi : player.colors.nameEn;
  if (isCurrentTurn) {
    if (turnPhase === 'ROLLING') {
      cueText = strings.rolling;
    } else if (turnPhase === 'SELECT_TOKEN') {
      cueText = strings.selectToken;
    } else if (turnPhase === 'MOVING') {
      cueText = strings.moving;
    } else if (turnPhase === 'NO_MOVES') {
      cueText = strings.noMove;
    } else if (bonusKey === 'cut') {
      cueText = strings.bonusCut;
    } else if (bonusKey === 'goal') {
      cueText = strings.bonusGoal;
    } else if (bonusKey === 'roll' && bonusValue !== null) {
      cueText = strings.bonusRoll(bonusValue);
    } else {
      cueText = strings.yourTurn;
    }
  }

  const anchorClass =
    player.side === 'top'
      ? 'fixed top-1.5 left-1/2 -translate-x-1/2 z-20'
      : player.side === 'bottom'
        ? 'fixed bottom-1.5 left-1/2 -translate-x-1/2 z-20'
        : player.side === 'left'
          ? 'fixed left-1.5 top-1/2 -translate-y-1/2 z-20'
          : 'fixed right-1.5 top-1/2 -translate-y-1/2 z-20';

  return (
    <div
      className={`${anchorClass} flex items-center justify-center pointer-events-none`}
      style={{
        width: isVerticalSide ? 54 : 216,
        height: isVerticalSide ? 216 : 54,
      }}
    >
      <div
        className={`pointer-events-auto flex items-center justify-between gap-1.5 px-2 rounded-xl border-2 transition-colors duration-150 ${
          isCurrentTurn
            ? 'bg-[#FFFDF8] shadow-lg opacity-100'
            : 'bg-[#F5F2EB]/92 border-neutral-400 opacity-85'
        }`}
        style={{
          width: 214,
          height: 52,
          transform: `rotate(${player.rotationDeg}deg)`,
          borderColor: isCurrentTurn ? player.colors.primary : '#78716C',
          boxShadow: isCurrentTurn ? `0 0 0 2px ${player.colors.ring}` : undefined,
        }}
        aria-label={`${playerTitle} controls`}
      >
        {/* Player Name & Turn Status */}
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-3.5 h-3.5 rounded-full border border-neutral-900 shrink-0"
            style={{ backgroundColor: player.colors.primary }}
            aria-hidden="true"
          />
          <div className="flex flex-col leading-tight min-w-0">
            <span className="text-[11px] font-extrabold text-neutral-900 whitespace-nowrap truncate max-w-[66px]">
              {playerTitle}
            </span>
            <span
              className="text-[10px] font-bold whitespace-nowrap truncate max-w-[68px]"
              style={{ color: isCurrentTurn ? player.colors.text : '#57534E' }}
            >
              {cueText}
            </span>
          </div>
        </div>

        {/* Exact Dice Result Display */}
        <div
          className={`w-10 h-10 rounded-lg border-2 flex items-center justify-center bg-white shrink-0 ${
            isRollingThisPlayer ? 'animate-dice-roll' : ''
          }`}
          style={{
            borderColor: isCurrentTurn ? '#111827' : '#A8A29E',
          }}
          aria-live={isCurrentTurn ? 'polite' : 'off'}
          aria-label={`${playerTitle} dice ${visibleDiceNumber ?? 'not rolled'}`}
        >
          <span className="font-dice text-lg font-bold text-neutral-900 leading-none">
            {visibleDiceNumber !== null ? visibleDiceNumber : '·'}
          </span>
        </div>

        {/* Touch-Friendly Roll Button */}
        <button
          type="button"
          disabled={!canRoll}
          onClick={onRoll}
          aria-label={`${playerTitle} ${strings.rollBtn}`}
          className={`min-h-[44px] min-w-[58px] px-2.5 rounded-lg font-extrabold text-xs tracking-tight whitespace-nowrap shrink-0 flex items-center justify-center transition-transform duration-150 ${
            canRoll
              ? 'cursor-pointer active:scale-95 shadow-sm'
              : 'cursor-not-allowed opacity-45'
          }`}
          style={{
            backgroundColor: canRoll ? player.colors.primary : '#D6D3D1',
            color: canRoll ? player.colors.contrastText : '#57534E',
          }}
        >
          {strings.rollBtn}
        </button>
      </div>
    </div>
  );
};
