import React, { useEffect, useMemo, useRef } from 'react';
import { GAME_RULES, PLAYERS_CONFIG } from '../config/gameConfig';
import {
  getCellCoordForProgress,
  getOwnerOfStartXCell,
  isCenterCell,
  isInnerSafeCell,
  isSafeXCell,
} from '../engine/boardPath';
import { GameState, LegalMove } from '../engine/gameEngine';
import { AnimalArtworkDefs, AnimalFigurine } from './AnimalArtwork';

export interface BoardPoint {
  x: number;
  y: number;
}

export interface ActiveBoardMoveAnimation {
  id: number;
  tokenId: string;
  playerIndex: number;
  waypoints: BoardPoint[];
  startTime: number;
  stepDurationMs: number;
  isHomeRelease?: boolean;
  isGoalFinish?: boolean;
}

export interface ActiveBoardCaptureAnimation {
  id: number;
  tokenId: string;
  playerIndex: number;
  from: BoardPoint;
  to: BoardPoint;
  startTime: number;
  highlightMs: number;
  durationMs: number;
}

interface RoyalBoardProps {
  gameState: GameState;
  legalMoves: LegalMove[];
  moveAnim: ActiveBoardMoveAnimation | null;
  captureAnims: ActiveBoardCaptureAnimation[];
  onSelectToken: (tokenId: string) => void;
}

const BOARD_VIEWBOX = 500;
const GRID_PAD = 14;
const TILE_GAP = 6;
const TILE_SPAN = (BOARD_VIEWBOX - GRID_PAD * 2 - TILE_GAP * 4) / 5; // 89.6
const TILE_PITCH = TILE_SPAN + TILE_GAP; // 95.6

export function getBoardCellCenter(row: number, col: number): BoardPoint {
  return {
    x: GRID_PAD + col * TILE_PITCH + TILE_SPAN / 2,
    y: GRID_PAD + row * TILE_PITCH + TILE_SPAN / 2,
  };
}

export function getBoardHomeSocketPoint(playerIndex: number, slotIndex: number): BoardPoint {
  const startCell = PLAYERS_CONFIG[playerIndex].startCell;
  const center = getBoardCellCenter(startCell.row, startCell.col);
  const col = slotIndex % 2;
  const row = Math.floor(slotIndex / 2);
  const dx = col === 0 ? -19 : 19;
  const dy = row === 0 ? -19 : 19;
  return { x: center.x + dx, y: center.y + dy };
}

function computeSlotOffsets(count: number, radius: number): [number, number][] {
  if (count <= 1) return [[0, 0]];
  if (count === 2) {
    return [
      [-radius * 0.78, 0],
      [radius * 0.78, 0],
    ];
  }
  if (count === 3) {
    return [
      [0, -radius * 0.8],
      [-radius * 0.78, radius * 0.6],
      [radius * 0.78, radius * 0.6],
    ];
  }
  const out: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.PI / 4;
    out.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return out;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

const HOME_SOCKET_OFFSETS: readonly [number, number][] = [
  [-19, -19],
  [19, -19],
  [-19, 19],
  [19, 19],
];

const HomeKingdomTile: React.FC<{
  ownerIdx: number;
  x: number;
  y: number;
  cx: number;
  cy: number;
}> = React.memo(({ ownerIdx, x, y, cx, cy }) => {
  const clipId = `homeKingdomClip-${ownerIdx}`;
  const s = TILE_SPAN;

  const socketTheme =
    ownerIdx === 0
      ? { fill: '#450A0A', rim: '#F59E0B', glow: 'rgba(254, 240, 138, 0.22)' }
      : ownerIdx === 1
        ? { fill: '#022C22', rim: '#34D399', glow: 'rgba(110, 231, 183, 0.2)' }
        : ownerIdx === 2
          ? { fill: '#6B2F06', rim: '#FEF08A', glow: 'rgba(255, 251, 235, 0.28)' }
          : { fill: '#09163A', rim: '#CBD5E1', glow: 'rgba(226, 232, 240, 0.24)' };

  const borderGrad =
    ownerIdx === 0
      ? 'url(#kingdomGoldBorder)'
      : ownerIdx === 1
        ? 'url(#kingdomEmeraldGoldBorder)'
        : ownerIdx === 2
          ? 'url(#kingdomImperialGoldBorder)'
          : 'url(#kingdomSilverBorder)';

  const bgGrad = `url(#kingdomBg-${ownerIdx})`;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={s}
        height={s}
        rx="10"
        fill={bgGrad}
        stroke={borderGrad}
        strokeWidth="2.8"
      />

      <g clipPath={`url(#${clipId})`}>
        <rect x={x} y={y} width={s} height={s} fill="url(#kingdomVignette)" />

        <g
          stroke={
            ownerIdx === 0
              ? '#450A0A'
              : ownerIdx === 1
                ? '#022C22'
                : ownerIdx === 2
                  ? '#5C2808'
                  : '#091434'
          }
          strokeWidth="5.5"
          strokeLinecap="round"
          opacity="0.45"
        >
          <line x1={x + 11} y1={y + 11} x2={x + s - 11} y2={y + s - 11} />
          <line x1={x + s - 11} y1={y + 11} x2={x + 11} y2={y + s - 11} />
        </g>

        {ownerIdx === 0 && (
          <g>
            <g fill="none" stroke="#FBBF24" strokeWidth="1.5" opacity="0.62">
              <path d={`M${x + 16} ${y + 5.5} Q${cx - 10} ${y + 9} ${cx} ${y + 4.5} Q${cx + 10} ${y + 9} ${x + s - 16} ${y + 5.5}`} />
              <path d={`M${x + 16} ${y + s - 5.5} Q${cx - 10} ${y + s - 9} ${cx} ${y + s - 4.5} Q${cx + 10} ${y + s - 9} ${x + s - 16} ${y + s - 5.5}`} />
              <path d={`M${x + 5.5} ${y + 16} Q${x + 9} ${cy - 10} ${x + 4.5} ${cy} Q${x + 9} ${cy + 10} ${x + 5.5} ${y + s - 16}`} />
              <path d={`M${x + s - 5.5} ${y + 16} Q${x + s - 9} ${cy - 10} ${x + s - 4.5} ${cy} Q${x + s - 9} ${cy + 10} ${x + s - 5.5} ${y + s - 16}`} />
            </g>
            <g fill="#F59E0B" opacity="0.52">
              <polygon points={`${cx - 5},${y + 3} ${cx},${y + 9.5} ${cx + 5},${y + 3}`} />
              <polygon points={`${cx - 5},${y + s - 3} ${cx},${y + s - 9.5} ${cx + 5},${y + s - 3}`} />
              <polygon points={`${x + 3},${cy - 5} ${x + 9.5},${cy} ${x + 3},${cy + 5}`} />
              <polygon points={`${x + s - 3},${cy - 5} ${x + s - 9.5},${cy} ${x + s - 3},${cy + 5}`} />
            </g>
            {[
              [x + 6, y + 6, 1, 1],
              [x + s - 6, y + 6, -1, 1],
              [x + 6, y + s - 6, 1, -1],
              [x + s - 6, y + s - 6, -1, -1],
            ].map(([px, py, sx, sy], idx) => (
              <path
                key={idx}
                d={`M${px} ${py} L${px + sx * 8} ${py + sy * 1.8} L${px + sx * 4.5} ${py + sy * 4.5} L${px + sx * 1.8} ${py + sy * 8} Z`}
                fill="#FACC15"
                opacity="0.82"
              />
            ))}
            <g transform={`translate(${cx}, ${cy})`} opacity="0.68">
              {Array.from({ length: 12 }).map((_, rIdx) => (
                <polygon
                  key={rIdx}
                  points="0,-13.0 2.0,-9.5 -2.0,-9.5"
                  fill="#FDE047"
                  transform={`rotate(${rIdx * 30})`}
                />
              ))}
            </g>
          </g>
        )}

        {ownerIdx === 1 && (
          <g>
            <g fill="#022C22" opacity="0.78">
              <path d={`M${cx - 14} ${y + 1.5} C${cx - 9} ${y + 6.5} ${cx - 4} ${y + 8} ${cx} ${y + 12} C${cx + 4} ${y + 8} ${cx + 9} ${y + 6.5} ${cx + 14} ${y + 1.5} Z`} />
              <path d={`M${cx - 14} ${y + s - 1.5} C${cx - 9} ${y + s - 6.5} ${cx - 4} ${y + s - 8} ${cx} ${y + s - 12} C${cx + 4} ${y + s - 8} ${cx + 9} ${y + s - 6.5} ${cx + 14} ${y + s - 1.5} Z`} />
              <path d={`M${x + 1.5} ${cy - 14} C${x + 6.5} ${cy - 9} ${x + 8} ${cy - 4} ${x + 12} ${cy} C${x + 8} ${cy + 4} ${x + 6.5} ${cy + 9} ${x + 1.5} ${cy + 14} Z`} />
              <path d={`M${x + s - 1.5} ${cy - 14} C${x + s - 6.5} ${cy - 9} ${x + s - 8} ${cy - 4} ${x + s - 12} ${cy} C${x + s - 8} ${cy + 4} ${x + s - 6.5} ${cy + 9} ${x + s - 1.5} ${cy + 14} Z`} />
              <path d={`M${x + 17} ${y + 1.8} L${x + 23} ${y + 1.8} L${x + 20} ${y + 8.5} Z`} />
              <path d={`M${x + s - 17} ${y + 1.8} L${x + s - 23} ${y + 1.8} L${x + s - 20} ${y + 8.5} Z`} />
              <path d={`M${x + 17} ${y + s - 1.8} L${x + 23} ${y + s - 1.8} L${x + 20} ${y + s - 8.5} Z`} />
              <path d={`M${x + s - 17} ${y + s - 1.8} L${x + s - 23} ${y + s - 1.8} L${x + s - 20} ${y + s - 8.5} Z`} />
            </g>
            <g fill="none" stroke="#34D399" strokeWidth="1" opacity="0.45">
              <path d={`M${x + 14} ${y + 4.5} Q${cx} ${y + 9.5} ${x + s - 14} ${y + 4.5}`} />
              <path d={`M${x + 14} ${y + s - 4.5} Q${cx} ${y + s - 9.5} ${x + s - 14} ${y + s - 4.5}`} />
              <path d={`M${x + 4.5} ${y + 14} Q${x + 9.5} ${cy} ${x + 4.5} ${y + s - 14}`} />
              <path d={`M${x + s - 4.5} ${y + 14} Q${x + s - 9.5} ${cy} ${x + s - 4.5} ${y + s - 14}`} />
            </g>
            {[
              [x + 4.5, y + 4.5, 1, 1],
              [x + s - 4.5, y + 4.5, -1, 1],
              [x + 4.5, y + s - 4.5, 1, -1],
              [x + s - 4.5, y + s - 4.5, -1, -1],
            ].map(([px, py, sx, sy], idx) => (
              <g key={idx}>
                <path
                  d={`M${px} ${py} C${px + sx * 6} ${py + sy * 1} ${px + sx * 9} ${py + sy * 4} ${px + sx * 9} ${py + sy * 7.5} C${px + sx * 5} ${py + sy * 7} ${px + sx * 1.5} ${py + sy * 5} ${px} ${py} Z`}
                  fill="#4ADE80"
                  opacity="0.56"
                />
                <path
                  d={`M${px} ${py} L${px + sx * 7} ${py + sy * 5.8}`}
                  stroke="#FDE047"
                  strokeWidth="0.95"
                  opacity="0.7"
                />
              </g>
            ))}
          </g>
        )}

        {ownerIdx === 2 && (
          <g>
            <g fill="none" stroke="#FEF08A" strokeWidth="1.4" opacity="0.72">
              <path d={`M${x + 14} ${y + 5.5} C${cx - 8} ${y + 9} ${cx - 4} ${y + 4.5} ${cx} ${y + 7.5} C${cx + 4} ${y + 4.5} ${cx + 8} ${y + 9} ${x + s - 14} ${y + 5.5}`} />
              <path d={`M${x + 14} ${y + s - 5.5} C${cx - 8} ${y + s - 9} ${cx - 4} ${y + s - 4.5} ${cx} ${y + s - 7.5} C${cx + 4} ${y + s - 4.5} ${cx + 8} ${y + s - 9} ${x + s - 14} ${y + s - 5.5}`} />
              <path d={`M${x + 5.5} ${y + 14} C${x + 9} ${cy - 8} ${x + 4.5} ${cy - 4} ${x + 7.5} ${cy} C${x + 4.5} ${cy + 4} ${x + 9} ${cy + 8} ${x + 5.5} ${y + s - 14}`} />
              <path d={`M${x + s - 5.5} ${y + 14} C${x + s - 9} ${cy - 8} ${x + s - 4.5} ${cy - 4} ${x + s - 7.5} ${cy} C${x + s - 4.5} ${cy + 4} ${x + s - 9} ${cy + 8} ${x + s - 5.5} ${y + s - 14}`} />
            </g>
            <g stroke="#FEF08A" strokeWidth="1.25" opacity="0.42">
              <line x1={cx} y1={y + 8} x2={cx} y2={y + s - 8} />
              <line x1={x + 8} y1={cy} x2={x + s - 8} y2={cy} />
            </g>
            <g fill="#FFFBEB" opacity="0.78">
              <circle cx={cx} cy={y + 7.2} r="1.7" />
              <circle cx={cx} cy={y + s - 7.2} r="1.7" />
              <circle cx={x + 7.2} cy={cy} r="1.7" />
              <circle cx={x + s - 7.2} cy={cy} r="1.7" />
            </g>
            {[
              [x + 6.5, y + 6.5, 1, 1],
              [x + s - 6.5, y + 6.5, -1, 1],
              [x + 6.5, y + s - 6.5, 1, -1],
              [x + s - 6.5, y + s - 6.5, -1, -1],
            ].map(([px, py, sx, sy], idx) => (
              <polygon
                key={idx}
                points={`${px},${py} ${px + sx * 6.5},${py + sy * 1.5} ${px + sx * 4},${py + sy * 4} ${px + sx * 1.5},${py + sy * 6.5}`}
                fill="#FFFBEB"
                opacity="0.76"
              />
            ))}
          </g>
        )}

        {ownerIdx === 3 && (
          <g>
            <g fill="none" stroke="#E2E8F0" strokeWidth="1.4" opacity="0.68">
              <path d={`M${x + 14} ${y + 5.5} Q${cx - 12} ${y + 9.5} ${cx} ${y + 5} Q${cx + 12} ${y + 9.5} ${x + s - 14} ${y + 5.5}`} />
              <path d={`M${x + 14} ${y + s - 5.5} Q${cx - 12} ${y + s - 9.5} ${cx} ${y + s - 5} Q${cx + 12} ${y + s - 9.5} ${x + s - 14} ${y + s - 5.5}`} />
              <path d={`M${x + 5.5} ${y + 14} Q${x + 9.5} ${cy - 12} ${x + 5} ${cy} Q${x + 9.5} ${cy + 12} ${x + 5.5} ${y + s - 14}`} />
              <path d={`M${x + s - 5.5} ${y + 14} Q${x + s - 9.5} ${cy - 12} ${x + s - 5} ${cy} Q${x + s - 9.5} ${cy + 12} ${x + s - 5.5} ${y + s - 14}`} />
            </g>
            <g fill="#F8FAFC" opacity="0.8">
              <circle cx={cx} cy={y + 6.8} r="1.6" />
              <circle cx={cx} cy={y + s - 6.8} r="1.6" />
              <circle cx={x + 6.8} cy={cy} r="1.6" />
              <circle cx={x + s - 6.8} cy={cy} r="1.6" />
            </g>
            {[
              [x + 5.5, y + 5.5, 1, 1],
              [x + s - 5.5, y + 5.5, -1, 1],
              [x + 5.5, y + s - 5.5, 1, -1],
              [x + s - 5.5, y + s - 5.5, -1, -1],
            ].map(([px, py, sx, sy], idx) => (
              <path
                key={idx}
                d={`M${px} ${py} C${px + sx * 6.5} ${py + sy * 1} ${px + sx * 7} ${py + sy * 4} ${px + sx * 4.5} ${py + sy * 4.5} C${px + sx * 4} ${py + sy * 7} ${px + sx * 1} ${py + sy * 6.5} ${px} ${py} Z`}
                fill="#E2E8F0"
                opacity="0.76"
              />
            ))}
            <g stroke="#93C5FD" strokeWidth="1.15" opacity="0.44">
              <line x1={cx} y1={y + 8} x2={cx} y2={y + s - 8} />
              <line x1={x + 8} y1={cy} x2={x + s - 8} y2={cy} />
            </g>
          </g>
        )}

        {HOME_SOCKET_OFFSETS.map(([dx, dy], sIdx) => (
          <g key={sIdx} transform={`translate(${cx + dx}, ${cy + dy})`}>
            <circle cx="0" cy="0" r="14.8" fill={socketTheme.glow} />
            <circle
              cx="0"
              cy="0"
              r="13.2"
              fill={socketTheme.fill}
              stroke={socketTheme.rim}
              strokeWidth="1.35"
              opacity="0.92"
            />
            <circle
              cx="0"
              cy="0"
              r="11.2"
              fill="none"
              stroke="rgba(255,255,255,0.2)"
              strokeWidth="0.8"
            />
          </g>
        ))}

        <g transform={`translate(${cx}, ${cy})`}>
          <circle
            cx="0"
            cy="0"
            r="10.4"
            fill={
              ownerIdx === 0
                ? '#7F1D1D'
                : ownerIdx === 1
                  ? '#064E3B'
                  : ownerIdx === 2
                    ? '#78350F'
                    : '#1E3A8A'
            }
            stroke={
              ownerIdx === 0 || ownerIdx === 2
                ? '#FDE047'
                : ownerIdx === 1
                  ? '#6EE7B7'
                  : '#E2E8F0'
            }
            strokeWidth="1.6"
          />

          {ownerIdx === 0 && (
            <g>
              <path
                d="M-4.2 -1.2 L-4.8 -5.4 L-1.8 -3.2 L0 -6.4 L1.8 -3.2 L4.8 -5.4 L4.2 -1.2 Z"
                fill="#FDE047"
                stroke="#78350F"
                strokeWidth="0.7"
              />
              <circle cx="0" cy="2.6" r="3.4" fill="#F59E0B" stroke="#FEF08A" strokeWidth="0.9" />
              <circle cx="-1.1" cy="2" r="0.65" fill="#450A0A" />
              <circle cx="1.1" cy="2" r="0.65" fill="#450A0A" />
              <polygon points="-0.9,3.3 0.9,3.3 0,4.3" fill="#450A0A" />
            </g>
          )}

          {ownerIdx === 1 && (
            <g>
              <circle cx="0" cy="0.5" r="5.6" fill="#F97316" stroke="#431407" strokeWidth="0.9" />
              <path
                d="M-2.2 -3 L0 -1 L2.2 -3 M0 -4.2 L0 -0.8"
                fill="none"
                stroke="#431407"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <path d="M-4.6 0.4 L-2.4 0.8 M4.6 0.4 L2.4 0.8" stroke="#431407" strokeWidth="1" strokeLinecap="round" />
              <circle cx="-1.6" cy="-0.4" r="0.7" fill="#1E1B18" />
              <circle cx="1.6" cy="-0.4" r="0.7" fill="#1E1B18" />
              <polygon points="-1,1.6 1,1.6 0,2.7" fill="#7F1D1D" />
            </g>
          )}

          {ownerIdx === 2 && (
            <g>
              <path
                d="M-4.4 -3.2 C-5.4 1.8 -3.2 5.2 0 5.2 C3.2 5.2 5.4 1.8 4.4 -3.2"
                fill="none"
                stroke="#FEF08A"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M-2.6 -4.6 L-3 -6.8 L-1 -5.6 L0 -7.2 L1 -5.6 L3 -6.8 L2.6 -4.6 Z"
                fill="#FFFBEB"
              />
              <circle cx="0" cy="0.6" r="1.4" fill="#FACC15" />
            </g>
          )}

          {ownerIdx === 3 && (
            <g>
              <path d="M-1.8 -1.5 C-5.2 -0.5 -5.8 3.6 -2.8 5 C-3.4 2.8 -2.8 0.8 -1.2 0 Z" fill="#F8FAFC" />
              <path d="M1.8 -1.5 C5.2 -0.5 5.8 3.6 2.8 5 C3.4 2.8 2.8 0.8 1.2 0 Z" fill="#F8FAFC" />
              <circle cx="0" cy="-2.2" r="2.8" fill="#60A5FA" stroke="#F8FAFC" strokeWidth="0.9" />
              <path
                d="M-0.7 -1 C-0.8 2.5 0.6 4.4 2.6 4"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>

        <rect
          x={x + 2.6}
          y={y + 2.6}
          width={s - 5.2}
          height={s - 5.2}
          rx="7.8"
          fill="none"
          stroke={
            ownerIdx === 0 || ownerIdx === 2
              ? 'rgba(254, 240, 138, 0.52)'
              : ownerIdx === 1
                ? 'rgba(167, 243, 208, 0.45)'
                : 'rgba(226, 232, 240, 0.5)'
          }
          strokeWidth="1.4"
        />
      </g>
    </g>
  );
});

const StaticBoardTiles: React.FC = React.memo(() => (
  <>
    <rect
      x="0"
      y="0"
      width={BOARD_VIEWBOX}
      height={BOARD_VIEWBOX}
      rx="18"
      fill="url(#boardWoodFrame)"
      stroke="#2A1205"
      strokeWidth="3"
    />
    <rect
      x="3"
      y="3"
      width={BOARD_VIEWBOX - 6}
      height={BOARD_VIEWBOX - 6}
      rx="15"
      fill="none"
      stroke="rgba(253, 230, 138, 0.28)"
      strokeWidth="1.5"
    />

    {Array.from({ length: 25 }).map((_, idx) => {
      const row = Math.floor(idx / 5);
      const col = idx % 5;
      const coord = { row, col };
      const x = GRID_PAD + col * TILE_PITCH;
      const y = GRID_PAD + row * TILE_PITCH;
      const cx = x + TILE_SPAN / 2;
      const cy = y + TILE_SPAN / 2;

      const ownerIdx = getOwnerOfStartXCell(coord);
      const isInner = isInnerSafeCell(coord);
      const isCenter = isCenterCell(coord);

      if (ownerIdx !== null) {
        return (
          <HomeKingdomTile
            key={`${row}-${col}`}
            ownerIdx={ownerIdx}
            x={x}
            y={y}
            cx={cx}
            cy={cy}
          />
        );
      }

      return (
        <g key={`${row}-${col}`}>
          <rect
            x={x}
            y={y}
            width={TILE_SPAN}
            height={TILE_SPAN}
            rx="10"
            fill={isCenter ? 'url(#centerGoldTileGrad)' : 'url(#creamTileGrad)'}
            stroke={isCenter ? '#78350F' : '#3E1E0B'}
            strokeWidth="2.2"
          />
          <rect
            x={x + 2.5}
            y={y + 2.5}
            width={TILE_SPAN - 5}
            height={TILE_SPAN - 5}
            rx="8"
            fill="none"
            stroke={isCenter ? 'rgba(255,251,235,0.55)' : 'rgba(255,255,255,0.85)'}
            strokeWidth="1.6"
          />

          {isInner && (
            <g>
              <circle cx={cx} cy={cy} r="28" fill="none" stroke="#4A2511" strokeWidth="5.5" />
              <circle cx={cx} cy={cy} r="17" fill="none" stroke="#4A2511" strokeWidth="4.8" />
              <circle cx={cx} cy={cy} r="6.8" fill="#4A2511" />
            </g>
          )}

          {isCenter && (
            <g>
              <g stroke="#3F2107" strokeWidth="7" strokeLinecap="round" opacity="0.9">
                <line x1={x + 14} y1={y + 14} x2={x + TILE_SPAN - 14} y2={y + TILE_SPAN - 14} />
                <line x1={x + TILE_SPAN - 14} y1={y + 14} x2={x + 14} y2={y + TILE_SPAN - 14} />
              </g>
              <g transform={`translate(${cx}, ${cy + 2})`}>
                <path
                  d="M-15 -14 C-26 -14 -26 2 -13 4"
                  fill="none"
                  stroke="#78350F"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M-15 -14 C-25 -14 -25 2 -13 4"
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M15 -14 C26 -14 26 2 13 4"
                  fill="none"
                  stroke="#78350F"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M15 -14 C25 -14 25 2 13 4"
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M-16 -19 L16 -19 L14 -3 C13 8 6 13 0 13 C-6 13 -13 8 -14 -3 Z"
                  fill="url(#trophyGoldGrad)"
                  stroke="#78350F"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M-10 -15 L-5 -15 L-4 4 C-7 2 -9 -2 -10 -7 Z"
                  fill="#FFFBEB"
                  opacity="0.7"
                />
                <rect
                  x="-4"
                  y="13"
                  width="8"
                  height="9"
                  fill="url(#trophyGoldGrad)"
                  stroke="#78350F"
                  strokeWidth="2"
                />
                <rect
                  x="-13"
                  y="21"
                  width="26"
                  height="6.5"
                  rx="2"
                  fill="#92400E"
                  stroke="#451A03"
                  strokeWidth="2"
                />
              </g>
            </g>
          )}
        </g>
      );
    })}
  </>
));

interface BoardTokenNodeProps {
  tokenId: string;
  playerIndex: number;
  playerName: string;
  restX: number;
  restY: number;
  restScale: number;
  isSelectable: boolean;
  isDimmed: boolean;
  onSelectToken: (tokenId: string) => void;
  registerGroupRef: (tokenId: string, el: SVGGElement | null) => void;
  registerShadowRef: (tokenId: string, el: SVGEllipseElement | null) => void;
}

const BoardTokenNode: React.FC<BoardTokenNodeProps> = React.memo(
  ({
    tokenId,
    playerIndex,
    playerName,
    restX,
    restY,
    restScale,
    isSelectable,
    isDimmed,
    onSelectToken,
    registerGroupRef,
    registerShadowRef,
  }) => {
    const targetY = isSelectable ? restY - 3.5 : restY;
    const targetScale = isSelectable ? restScale * 1.12 : restScale;
    const targetOpacity = isDimmed ? 0.52 : 1;

    return (
      <g
        ref={(el) => registerGroupRef(tokenId, el)}
        transform={`translate(${targetXStr(restX)}, ${targetXStr(targetY)}) scale(${targetScale.toFixed(3)})`}
        opacity={targetOpacity}
        onClick={isSelectable ? () => onSelectToken(tokenId) : undefined}
        onKeyDown={
          isSelectable
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectToken(tokenId);
                }
              }
            : undefined
        }
        role={isSelectable ? 'button' : undefined}
        tabIndex={isSelectable ? 0 : undefined}
        aria-label={isSelectable ? `Move ${playerName} token` : undefined}
        style={{ cursor: isSelectable ? 'pointer' : 'default' }}
      >
        {isSelectable && (
          <g className="animate-token-ready">
            <circle
              cx="0"
              cy="6"
              r="23"
              fill="rgba(250, 204, 21, 0.28)"
              stroke="#FDE047"
              strokeWidth="3.4"
            />
          </g>
        )}

        <ellipse
          ref={(el) => registerShadowRef(tokenId, el)}
          cx="1"
          cy="11.6"
          rx="16.5"
          ry="6.8"
          fill="url(#tokenSoftShadowGrad)"
        />

        <AnimalFigurine playerIndex={playerIndex} />

        {isSelectable && <circle cx="0" cy="-6" r="25" fill="transparent" />}
      </g>
    );
  }
);

function targetXStr(val: number): string {
  return val.toFixed(2);
}

const EMPTY_CAP_MAP = new Map<string, ActiveBoardCaptureAnimation>();

export const RoyalBoard: React.FC<RoyalBoardProps> = React.memo(
  ({ gameState, legalMoves, moveAnim, captureAnims, onSelectToken }) => {
    const pawnGroupRefs = useRef<Map<string, SVGGElement>>(new Map());
    const internalShadowRefs = useRef<Map<string, SVGEllipseElement>>(new Map());
    const captureRingRefs = useRef<(SVGCircleElement | null)[]>([]);
    const captureInnerRingRefs = useRef<(SVGCircleElement | null)[]>([]);
    const captureFlashRefs = useRef<(SVGCircleElement | null)[]>([]);
    const captureParticlesRef = useRef<(SVGCircleElement | null)[][]>([[], [], [], []]);
    const movingShadowRef = useRef<SVGEllipseElement | null>(null);
    const goalBurstRef = useRef<SVGCircleElement | null>(null);

    const stateRef = useRef(gameState);
    stateRef.current = gameState;
    const moveAnimRef = useRef(moveAnim);
    moveAnimRef.current = moveAnim;
    const captureAnimsRef = useRef(captureAnims);
    captureAnimsRef.current = captureAnims;

    const legalTokenIds = useMemo(() => new Set(legalMoves.map((m) => m.tokenId)), [legalMoves]);
    const legalRef = useRef(legalTokenIds);
    legalRef.current = legalTokenIds;

    const registerGroupRef = React.useCallback((tokenId: string, el: SVGGElement | null) => {
      if (el) pawnGroupRefs.current.set(tokenId, el);
      else pawnGroupRefs.current.delete(tokenId);
    }, []);

    const registerShadowRef = React.useCallback((tokenId: string, el: SVGEllipseElement | null) => {
      if (el) internalShadowRefs.current.set(tokenId, el);
      else internalShadowRefs.current.delete(tokenId);
    }, []);

    const restingTargets = useMemo(() => {
      const map = new Map<string, { x: number; y: number; scale: number }>();
      const cellBuckets = new Map<string, string[]>();
      const finishedList: string[] = [];

      for (const token of gameState.tokens) {
        if (token.progress === GAME_RULES.goalProgress) {
          finishedList.push(token.id);
        } else if (token.progress >= 0) {
          const coord = getCellCoordForProgress(token.playerIndex, token.progress);
          if (coord) {
            const key = `${coord.row}-${coord.col}`;
            const list = cellBuckets.get(key);
            if (list) list.push(token.id);
            else cellBuckets.set(key, [token.id]);
          }
        }
      }

      for (const token of gameState.tokens) {
        if (token.progress === GAME_RULES.homeProgress) {
          const pt = getBoardHomeSocketPoint(token.playerIndex, token.slotIndex);
          map.set(token.id, { x: pt.x, y: pt.y, scale: 0.66 });
        } else if (token.progress === GAME_RULES.goalProgress) {
          const center = getBoardCellCenter(2, 2);
          const idx = finishedList.indexOf(token.id);
          const offsets = computeSlotOffsets(finishedList.length, 21);
          const [ox, oy] = offsets[Math.max(0, idx)] ?? [0, 0];
          map.set(token.id, {
            x: center.x + ox,
            y: center.y + oy,
            scale: finishedList.length > 4 ? 0.6 : 0.72,
          });
        } else {
          const coord = getCellCoordForProgress(token.playerIndex, token.progress);
          if (coord) {
            const center = getBoardCellCenter(coord.row, coord.col);
            const bucket = cellBuckets.get(`${coord.row}-${coord.col}`) ?? [token.id];
            const idx = bucket.indexOf(token.id);
            const onStartX = isSafeXCell(coord);
            const spread = bucket.length > 1 ? (onStartX ? 11 : 17) : 0;
            const offsets = computeSlotOffsets(bucket.length, spread);
            const [ox, oy] = offsets[Math.max(0, idx)] ?? [0, 0];
            const scale = onStartX
              ? 0.72
              : bucket.length > 2
                ? 0.72
                : bucket.length === 2
                  ? 0.84
                  : 0.96;
            map.set(token.id, { x: center.x + ox, y: center.y + oy, scale });
          }
        }
      }

      return map;
    }, [gameState.tokens]);

    const restingRef = useRef(restingTargets);
    restingRef.current = restingTargets;

    const animStateRef = useRef<{
      lastMovingId: string | null;
      lastMovingWasGoal: boolean;
      goalBurstStart: number | null;
      landingBounceMap: Map<string, { time: number; isGoal: boolean }>;
      tokenDomCache: Map<string, { transform: string; opacity: string; shadowOpacity: string }>;
      wasGoalBurstVisible: boolean;
      wasMoveShadowVisible: boolean;
      capSlotActive: [boolean, boolean, boolean, boolean];
      kickLoop: (() => void) | null;
    }>({
      lastMovingId: null,
      lastMovingWasGoal: false,
      goalBurstStart: null,
      landingBounceMap: new Map(),
      tokenDomCache: new Map(),
      wasGoalBurstVisible: false,
      wasMoveShadowVisible: false,
      capSlotActive: [false, false, false, false],
      kickLoop: null,
    });

    // Demand-driven animation loop: runs ONLY while token movement, captures, or landing bounces are active,
    // and cleanly idles at 0% JS/rAF CPU usage during resting and token-selection turns (GPU CSS handles ready pulse).
    useEffect(() => {
      let rafId = 0;
      let alive = true;
      const animMeta = animStateRef.current;

      const setTokenAttrs = (
        tokenId: string,
        gEl: SVGGElement,
        innerShadowEl: SVGEllipseElement | undefined,
        transform: string,
        opacity: string,
        shadowOpacity: string
      ) => {
        let cached = animMeta.tokenDomCache.get(tokenId);
        if (!cached) {
          cached = { transform: '', opacity: '', shadowOpacity: '' };
          animMeta.tokenDomCache.set(tokenId, cached);
        }
        if (cached.transform !== transform) {
          gEl.setAttribute('transform', transform);
          cached.transform = transform;
        }
        if (cached.opacity !== opacity) {
          gEl.setAttribute('opacity', opacity);
          cached.opacity = opacity;
        }
        if (innerShadowEl && cached.shadowOpacity !== shadowOpacity) {
          innerShadowEl.setAttribute('opacity', shadowOpacity);
          cached.shadowOpacity = shadowOpacity;
        }
      };

      const tick = () => {
        rafId = 0;
        if (!alive) return;

        const now = performance.now();
        const curState = stateRef.current;
        const curMove = moveAnimRef.current;
        const curCaps = captureAnimsRef.current;
        const curLegal = legalRef.current;
        const targets = restingRef.current;

        if (animMeta.lastMovingId && (!curMove || curMove.tokenId !== animMeta.lastMovingId)) {
          animMeta.landingBounceMap.set(animMeta.lastMovingId, {
            time: now,
            isGoal: animMeta.lastMovingWasGoal,
          });
          if (animMeta.lastMovingWasGoal) {
            animMeta.goalBurstStart = now;
          }
          animMeta.lastMovingId = null;
          animMeta.lastMovingWasGoal = false;
        }
        if (curMove) {
          animMeta.lastMovingId = curMove.tokenId;
          animMeta.lastMovingWasGoal = Boolean(curMove.isGoalFinish);
        }

        let capMap: Map<string, ActiveBoardCaptureAnimation> = EMPTY_CAP_MAP;
        if (curCaps.length > 0) {
          capMap = new Map<string, ActiveBoardCaptureAnimation>();
          for (const c of curCaps) capMap.set(c.tokenId, c);
        }

        const goalEl = goalBurstRef.current;
        if (goalEl) {
          if (animMeta.goalBurstStart !== null) {
            const gt = (now - animMeta.goalBurstStart) / 420;
            if (gt >= 1) {
              animMeta.goalBurstStart = null;
              if (animMeta.wasGoalBurstVisible) {
                goalEl.setAttribute('visibility', 'hidden');
                animMeta.wasGoalBurstVisible = false;
              }
            } else {
              if (!animMeta.wasGoalBurstVisible) {
                goalEl.setAttribute('visibility', 'visible');
                animMeta.wasGoalBurstVisible = true;
              }
              goalEl.setAttribute('r', (16 + gt * 44).toFixed(1));
              goalEl.setAttribute('stroke-opacity', ((1 - gt) * 0.92).toFixed(2));
            }
          } else if (animMeta.wasGoalBurstVisible) {
            goalEl.setAttribute('visibility', 'hidden');
            animMeta.wasGoalBurstVisible = false;
          }
        }

        for (let rIdx = 0; rIdx < 4; rIdx++) {
          const capItem = curCaps[rIdx];
          if (capItem) {
            animMeta.capSlotActive[rIdx] = true;
            const ringEl = captureRingRefs.current[rIdx];
            const innerRingEl = captureInnerRingRefs.current[rIdx];
            const flashEl = captureFlashRefs.current[rIdx];
            const particleEls = captureParticlesRef.current[rIdx] || [];
            const ringElapsed = Math.max(0, now - capItem.startTime);
            const ringDur = capItem.highlightMs + 280;
            const victimColor =
              PLAYERS_CONFIG[capItem.playerIndex]?.colors.primary ?? '#EF4444';

            if (ringEl) {
              if (ringElapsed <= ringDur) {
                const rt = ringElapsed / ringDur;
                const easedRt = 1 - Math.pow(1 - rt, 2);
                ringEl.setAttribute('visibility', 'visible');
                ringEl.setAttribute('cx', capItem.from.x.toFixed(1));
                ringEl.setAttribute('cy', capItem.from.y.toFixed(1));
                ringEl.setAttribute('r', (12 + easedRt * 46).toFixed(1));
                ringEl.setAttribute('stroke', victimColor);
                ringEl.setAttribute('stroke-opacity', ((1 - rt) * 0.92).toFixed(2));
              } else {
                ringEl.setAttribute('visibility', 'hidden');
              }
            }

            if (innerRingEl) {
              const innerElapsed = ringElapsed - 45;
              const innerDur = capItem.highlightMs + 220;
              if (innerElapsed >= 0 && innerElapsed <= innerDur) {
                const irt = innerElapsed / innerDur;
                const easedIrt = 1 - Math.pow(1 - irt, 2);
                innerRingEl.setAttribute('visibility', 'visible');
                innerRingEl.setAttribute('cx', capItem.from.x.toFixed(1));
                innerRingEl.setAttribute('cy', capItem.from.y.toFixed(1));
                innerRingEl.setAttribute('r', (8 + easedIrt * 32).toFixed(1));
                innerRingEl.setAttribute('stroke-opacity', ((1 - irt) * 0.85).toFixed(2));
              } else {
                innerRingEl.setAttribute('visibility', 'hidden');
              }
            }

            if (flashEl) {
              if (ringElapsed <= capItem.highlightMs) {
                const ft = ringElapsed / capItem.highlightMs;
                flashEl.setAttribute('visibility', 'visible');
                flashEl.setAttribute('cx', capItem.from.x.toFixed(1));
                flashEl.setAttribute('cy', capItem.from.y.toFixed(1));
                flashEl.setAttribute('r', (10 + ft * 26).toFixed(1));
                flashEl.setAttribute('opacity', ((1 - ft) * 0.88).toFixed(2));
              } else {
                flashEl.setAttribute('visibility', 'hidden');
              }
            }

            const particleDur = capItem.highlightMs + 300;
            for (let pIdx = 0; pIdx < 8; pIdx++) {
              const pEl = particleEls[pIdx];
              if (!pEl) continue;
              if (ringElapsed <= particleDur) {
                const pt = ringElapsed / particleDur;
                const dist = (1 - Math.pow(1 - pt, 2.2)) * (pIdx % 2 === 0 ? 44 : 34);
                const angle = (pIdx / 8) * Math.PI * 2 + Math.PI / 8;
                const px = capItem.from.x + Math.cos(angle) * dist;
                const py =
                  capItem.from.y + Math.sin(angle) * dist - Math.sin(pt * Math.PI) * 8;
                const pr = (1 - pt * 0.65) * (pIdx % 2 === 0 ? 4.2 : 3.2);
                pEl.setAttribute('visibility', 'visible');
                pEl.setAttribute('cx', px.toFixed(1));
                pEl.setAttribute('cy', py.toFixed(1));
                pEl.setAttribute('r', pr.toFixed(2));
                pEl.setAttribute('fill', pIdx % 2 === 0 ? '#FEF08A' : victimColor);
                pEl.setAttribute('opacity', (1 - Math.pow(pt, 1.4)).toFixed(2));
              } else {
                pEl.setAttribute('visibility', 'hidden');
              }
            }
          } else if (animMeta.capSlotActive[rIdx]) {
            animMeta.capSlotActive[rIdx] = false;
            const ringEl = captureRingRefs.current[rIdx];
            const innerRingEl = captureInnerRingRefs.current[rIdx];
            const flashEl = captureFlashRefs.current[rIdx];
            const particleEls = captureParticlesRef.current[rIdx] || [];
            if (ringEl) ringEl.setAttribute('visibility', 'hidden');
            if (innerRingEl) innerRingEl.setAttribute('visibility', 'hidden');
            if (flashEl) flashEl.setAttribute('visibility', 'hidden');
            for (let pIdx = 0; pIdx < particleEls.length; pIdx++) {
              const pEl = particleEls[pIdx];
              if (pEl) pEl.setAttribute('visibility', 'hidden');
            }
          }
        }

        if (!curMove && animMeta.wasMoveShadowVisible && movingShadowRef.current) {
          movingShadowRef.current.setAttribute('visibility', 'hidden');
          animMeta.wasMoveShadowVisible = false;
        }

        const isSelectionPhase = curState.turnPhase === 'SELECT_TOKEN' && curLegal.size > 0;

        for (const token of curState.tokens) {
          const gEl = pawnGroupRefs.current.get(token.id);
          if (!gEl) continue;
          const innerShadowEl = internalShadowRefs.current.get(token.id);

          if (curMove && curMove.tokenId === token.id) {
            const totalSteps = Math.max(1, curMove.waypoints.length - 1);
            const totalDur = totalSteps * curMove.stepDurationMs;
            const elapsed = Math.min(Math.max(0, now - curMove.startTime), totalDur);
            const stepIndex = Math.min(
              totalSteps - 1,
              Math.floor(elapsed / curMove.stepDurationMs)
            );
            const localT =
              elapsed >= totalDur
                ? 1
                : (elapsed - stepIndex * curMove.stepDurationMs) / curMove.stepDurationMs;

            const pA = curMove.waypoints[stepIndex];
            const pB = curMove.waypoints[stepIndex + 1];
            const easeT = smoothstep(localT);
            const hopArc = Math.sin(localT * Math.PI);
            const isPopOut = Boolean(curMove.isHomeRelease && stepIndex === 0);
            const hopHeight = isPopOut ? 36 : 27;

            const groundX = pA.x + (pB.x - pA.x) * easeT;
            const groundY = pA.y + (pB.y - pA.y) * easeT;
            const y = groundY - hopArc * hopHeight;
            const tilt = Math.sin(localT * Math.PI * 2) * (isPopOut ? 9 : 7);
            const baseScale = isPopOut
              ? 0.68 + (1 - Math.pow(1 - localT, 2)) * 0.3 + hopArc * 0.22
              : 0.96 + hopArc * 0.2;
            const strideCurve =
              hopArc > 0.22 ? (hopArc - 0.22) / 0.78 : -((0.22 - hopArc) / 0.22) * 0.48;
            const sx = baseScale * (1 - strideCurve * 0.075);
            const sy = baseScale * (1 + strideCurve * 0.11);

            if (movingShadowRef.current) {
              const shadowScale = 0.94 - hopArc * 0.28;
              if (!animMeta.wasMoveShadowVisible) {
                movingShadowRef.current.setAttribute('visibility', 'visible');
                animMeta.wasMoveShadowVisible = true;
              }
              movingShadowRef.current.setAttribute('cx', (groundX + 1.2).toFixed(2));
              movingShadowRef.current.setAttribute('cy', (groundY + 11.4).toFixed(2));
              movingShadowRef.current.setAttribute('rx', (16.5 * shadowScale).toFixed(2));
              movingShadowRef.current.setAttribute('ry', (7.2 * shadowScale).toFixed(2));
              movingShadowRef.current.setAttribute('opacity', (0.78 - hopArc * 0.36).toFixed(2));
            }

            setTokenAttrs(
              token.id,
              gEl,
              innerShadowEl,
              `translate(${groundX.toFixed(2)}, ${y.toFixed(2)}) rotate(${tilt.toFixed(1)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
              '1',
              '0'
            );
            continue;
          }

          const cap = capMap.get(token.id);
          if (cap) {
            const capElapsed = Math.max(0, now - cap.startTime);
            if (capElapsed < cap.highlightMs) {
              const ht = capElapsed / cap.highlightMs;
              const shakeX = Math.sin(ht * Math.PI * 8) * 5.2 * (1 - ht * 0.4);
              const liftY = -Math.sin(ht * Math.PI) * 14;
              const s = 1.02 + Math.sin(ht * Math.PI) * 0.26;
              const flashOpacity = Math.floor(ht * 6) % 2 === 0 ? '1' : '0.55';
              setTokenAttrs(
                token.id,
                gEl,
                innerShadowEl,
                `translate(${(cap.from.x + shakeX).toFixed(2)}, ${(cap.from.y + liftY).toFixed(2)}) scale(${s.toFixed(3)})`,
                flashOpacity,
                '1'
              );
            } else {
              const rawT = Math.min(1, (capElapsed - cap.highlightMs) / cap.durationMs);
              const t = smoothstep(rawT);
              const x = cap.from.x + (cap.to.x - cap.from.x) * t;
              const y = cap.from.y + (cap.to.y - cap.from.y) * t - Math.sin(t * Math.PI) * 26;
              const s = 0.92 - t * 0.26;
              const spin = Math.sin(t * Math.PI) * 22;
              setTokenAttrs(
                token.id,
                gEl,
                innerShadowEl,
                `translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${spin.toFixed(1)}) scale(${s.toFixed(3)})`,
                '1',
                '1'
              );
            }
            continue;
          }

          const rest = targets.get(token.id);
          if (!rest) continue;

          const bounceInfo = animMeta.landingBounceMap.get(token.id);
          if (bounceInfo !== undefined) {
            const dur = bounceInfo.isGoal ? 360 : 220;
            const bt = (now - bounceInfo.time) / dur;
            if (bt >= 1) {
              animMeta.landingBounceMap.delete(token.id);
            } else if (bounceInfo.isGoal) {
              const hopLift = -Math.abs(Math.sin(bt * Math.PI * 2)) * (1 - bt) * 14;
              const squash = Math.sin(bt * Math.PI * 3) * (1 - bt) * 0.18;
              const sx = rest.scale * (1 + squash * 0.85);
              const sy = rest.scale * (1 - squash);
              setTokenAttrs(
                token.id,
                gEl,
                innerShadowEl,
                `translate(${rest.x.toFixed(2)}, ${(rest.y + hopLift).toFixed(2)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
                '1',
                '1'
              );
              continue;
            } else {
              const settleLift = -Math.abs(Math.sin(bt * Math.PI)) * (1 - bt) * 4.5;
              const squash = Math.sin(bt * Math.PI * 2) * (1 - bt) * 0.16;
              const sx = rest.scale * (1 + squash * 0.82);
              const sy = rest.scale * (1 - squash);
              setTokenAttrs(
                token.id,
                gEl,
                innerShadowEl,
                `translate(${rest.x.toFixed(2)}, ${(rest.y + settleLift).toFixed(2)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
                '1',
                '1'
              );
              continue;
            }
          }

          const isSelectable = isSelectionPhase && curLegal.has(token.id);
          const isDimmed = isSelectionPhase && !isSelectable;
          const targetY = isSelectable ? rest.y - 3.5 : rest.y;
          const targetScale = isSelectable ? rest.scale * 1.12 : rest.scale;
          setTokenAttrs(
            token.id,
            gEl,
            innerShadowEl,
            `translate(${rest.x.toFixed(2)}, ${targetY.toFixed(2)}) scale(${targetScale.toFixed(3)})`,
            isDimmed ? '0.52' : '1',
            '1'
          );
        }

        const shouldContinue =
          Boolean(curMove) ||
          curCaps.length > 0 ||
          animMeta.landingBounceMap.size > 0 ||
          animMeta.goalBurstStart !== null;

        if (shouldContinue && alive) {
          rafId = requestAnimationFrame(tick);
        }
      };

      const kickLoop = () => {
        if (alive && rafId === 0) {
          rafId = requestAnimationFrame(tick);
        }
      };

      animMeta.kickLoop = kickLoop;
      kickLoop();

      return () => {
        alive = false;
        animMeta.kickLoop = null;
        if (rafId !== 0) cancelAnimationFrame(rafId);
      };
    }, []);

    // Wake up demand-driven render loop only when board tokens or animations update
    useEffect(() => {
      animStateRef.current.tokenDomCache.clear();
      if (moveAnim || captureAnims.length > 0 || animStateRef.current.landingBounceMap.size > 0 || animStateRef.current.goalBurstStart !== null) {
        animStateRef.current.kickLoop?.();
      }
    }, [gameState.tokens, gameState.turnPhase, legalTokenIds, moveAnim, captureAnims]);

    const orderedTokens = useMemo(() => {
      return [...gameState.tokens].sort((a, b) => {
        if (moveAnim?.tokenId === a.id) return 1;
        if (moveAnim?.tokenId === b.id) return -1;
        const ta = restingTargets.get(a.id)?.y ?? 0;
        const tb = restingTargets.get(b.id)?.y ?? 0;
        return ta - tb;
      });
    }, [gameState.tokens, moveAnim?.tokenId, restingTargets]);

    return (
      <div
        className="relative aspect-square w-full h-full max-w-full max-h-full select-none rounded-[18px] shadow-[0_14px_28px_rgba(0,0,0,0.65)]"
        aria-label="5 by 5 Changa Po Game Board"
      >
        <svg viewBox={`0 0 ${BOARD_VIEWBOX} ${BOARD_VIEWBOX}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="boardWoodFrame" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#5C3016" />
              <stop offset="50%" stopColor="#46220D" />
              <stop offset="100%" stopColor="#2F1607" />
            </linearGradient>

            <linearGradient id="creamTileGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFDF5" />
              <stop offset="100%" stopColor="#F3E5C3" />
            </linearGradient>

            <linearGradient id="centerGoldTileGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="32%" stopColor="#F59E0B" />
              <stop offset="65%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>

            <AnimalArtworkDefs />

            <radialGradient id="kingdomBg-0" cx="50%" cy="46%" r="65%">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="55%" stopColor="#991B1B" />
              <stop offset="100%" stopColor="#5C0B0B" />
            </radialGradient>
            <radialGradient id="kingdomBg-1" cx="50%" cy="46%" r="65%">
              <stop offset="0%" stopColor="#16A34A" />
              <stop offset="55%" stopColor="#065F46" />
              <stop offset="100%" stopColor="#022C22" />
            </radialGradient>
            <radialGradient id="kingdomBg-2" cx="50%" cy="46%" r="65%">
              <stop offset="0%" stopColor="#FACC15" />
              <stop offset="58%" stopColor="#CA8A04" />
              <stop offset="100%" stopColor="#78350F" />
            </radialGradient>
            <radialGradient id="kingdomBg-3" cx="50%" cy="46%" r="65%">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="56%" stopColor="#1E3A8A" />
              <stop offset="100%" stopColor="#0F172A" />
            </radialGradient>
            <radialGradient id="kingdomVignette" cx="50%" cy="50%" r="72%">
              <stop offset="52%" stopColor="rgba(0,0,0,0)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
            </radialGradient>

            <linearGradient id="kingdomGoldBorder" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
            <linearGradient id="kingdomEmeraldGoldBorder" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="50%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
            <linearGradient id="kingdomImperialGoldBorder" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="48%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
            <linearGradient id="kingdomSilverBorder" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="50%" stopColor="#93C5FD" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>

            <radialGradient id="tokenSoftShadowGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#020617" stopOpacity="0.52" />
              <stop offset="55%" stopColor="#020617" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="captureFlashGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#FDE047" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>

            {PLAYERS_CONFIG.map((cfg) => {
              const tileX = GRID_PAD + cfg.startCell.col * TILE_PITCH;
              const tileY = GRID_PAD + cfg.startCell.row * TILE_PITCH;
              return (
                <clipPath key={`home-clip-${cfg.index}`} id={`homeKingdomClip-${cfg.index}`}>
                  <rect
                    x={tileX + 1.5}
                    y={tileY + 1.5}
                    width={TILE_SPAN - 3}
                    height={TILE_SPAN - 3}
                    rx="8.8"
                  />
                </clipPath>
              );
            })}
          </defs>

          <StaticBoardTiles />

          <ellipse
            ref={movingShadowRef}
            cx="250"
            cy="250"
            rx="16"
            ry="7"
            fill="url(#tokenSoftShadowGrad)"
            visibility="hidden"
          />

          <circle
            ref={goalBurstRef}
            cx="250"
            cy="250"
            r="16"
            fill="none"
            stroke="#FDE047"
            strokeWidth="5"
            visibility="hidden"
          />

          {[0, 1, 2, 3].map((rIdx) => (
            <g key={rIdx}>
              <circle
                ref={(el) => {
                  captureFlashRefs.current[rIdx] = el;
                }}
                cx="250"
                cy="250"
                r="14"
                fill="url(#captureFlashGrad)"
                visibility="hidden"
              />
              <circle
                ref={(el) => {
                  captureRingRefs.current[rIdx] = el;
                }}
                cx="250"
                cy="250"
                r="14"
                fill="none"
                stroke="#EF4444"
                strokeWidth="4.2"
                visibility="hidden"
              />
              <circle
                ref={(el) => {
                  captureInnerRingRefs.current[rIdx] = el;
                }}
                cx="250"
                cy="250"
                r="10"
                fill="none"
                stroke="#FEF08A"
                strokeWidth="2.8"
                visibility="hidden"
              />
              {[0, 1, 2, 3, 4, 5, 6, 7].map((pIdx) => (
                <circle
                  key={pIdx}
                  ref={(el) => {
                    if (!captureParticlesRef.current[rIdx]) {
                      captureParticlesRef.current[rIdx] = [];
                    }
                    captureParticlesRef.current[rIdx][pIdx] = el;
                  }}
                  cx="250"
                  cy="250"
                  r="3.5"
                  fill="#FEF08A"
                  visibility="hidden"
                />
              ))}
            </g>
          ))}

          {orderedTokens.map((token) => {
            const rest = restingTargets.get(token.id) ?? { x: 250, y: 250, scale: 0.7 };
            const isSelectionPhase =
              gameState.turnPhase === 'SELECT_TOKEN' && legalTokenIds.size > 0;
            const isSelectable = isSelectionPhase && legalTokenIds.has(token.id);
            const isDimmed = isSelectionPhase && !isSelectable;
            const playerName = PLAYERS_CONFIG[token.playerIndex].labelEn;

            return (
              <BoardTokenNode
                key={token.id}
                tokenId={token.id}
                playerIndex={token.playerIndex}
                playerName={playerName}
                restX={rest.x}
                restY={rest.y}
                restScale={rest.scale}
                isSelectable={isSelectable}
                isDimmed={isDimmed}
                onSelectToken={onSelectToken}
                registerGroupRef={registerGroupRef}
                registerShadowRef={registerShadowRef}
              />
            );
          })}
        </svg>
      </div>
    );
  }
);
