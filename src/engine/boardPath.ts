import {
  BOARD_3D,
  CENTER_CELL,
  CellCoord,
  PLAYERS_CONFIG,
  SAFE_INNER_CELLS,
  SAFE_X_CELLS,
} from '../config/gameConfig';

/** 16-cell outer counter-clockwise ring starting at Bottom midpoint (4,2) */
const OUTER_RING_CCW: readonly CellCoord[] = [
  { row: 4, col: 2 },
  { row: 4, col: 3 },
  { row: 4, col: 4 },
  { row: 3, col: 4 },
  { row: 2, col: 4 },
  { row: 1, col: 4 },
  { row: 0, col: 4 },
  { row: 0, col: 3 },
  { row: 0, col: 2 },
  { row: 0, col: 1 },
  { row: 0, col: 0 },
  { row: 1, col: 0 },
  { row: 2, col: 0 },
  { row: 3, col: 0 },
  { row: 4, col: 0 },
  { row: 4, col: 1 },
];

/** 8-cell inner clockwise ring starting at (3,1) */
const INNER_RING_CW: readonly CellCoord[] = [
  { row: 3, col: 1 },
  { row: 2, col: 1 },
  { row: 1, col: 1 },
  { row: 1, col: 2 },
  { row: 1, col: 3 },
  { row: 2, col: 3 },
  { row: 3, col: 3 },
  { row: 3, col: 2 },
];

function buildPathForPlayer(outerStartOffset: number, innerStartOffset: number): CellCoord[] {
  const path: CellCoord[] = [];
  for (let i = 0; i < OUTER_RING_CCW.length; i++) {
    path.push(OUTER_RING_CCW[(outerStartOffset + i) % OUTER_RING_CCW.length]);
  }
  for (let i = 0; i < INNER_RING_CW.length; i++) {
    path.push(INNER_RING_CW[(innerStartOffset + i) % INNER_RING_CW.length]);
  }
  path.push(CENTER_CELL);
  return path;
}

export const PLAYER_PATHS: readonly (readonly CellCoord[])[] = PLAYERS_CONFIG.map((player) =>
  buildPathForPlayer(player.outerStartOffset, player.innerStartOffset)
);

export function isSameCell(a: CellCoord, b: CellCoord): boolean {
  return a.row === b.row && a.col === b.col;
}

export function isSafeXCell(cell: CellCoord): boolean {
  return SAFE_X_CELLS.some((safe) => isSameCell(safe, cell));
}

export function isInnerSafeCell(cell: CellCoord): boolean {
  return SAFE_INNER_CELLS.some((safe) => isSameCell(safe, cell));
}

/** Total 8 Safe Zones per GDD: 4 outer 'X' Starting Homes + 4 inner '◎' Safe Zones */
export function isSafeZoneCell(cell: CellCoord): boolean {
  return isSafeXCell(cell) || isInnerSafeCell(cell);
}

export function isCenterCell(cell: CellCoord): boolean {
  return isSameCell(cell, CENTER_CELL);
}

export function getCellCoordForProgress(playerIndex: number, progress: number): CellCoord | null {
  const path = PLAYER_PATHS[playerIndex];
  if (!path || progress < 0 || progress >= path.length) {
    return null;
  }
  return path[progress];
}

export function getOwnerOfStartXCell(cell: CellCoord): number | null {
  const owner = PLAYERS_CONFIG.find((p) => isSameCell(p.startCell, cell));
  return owner ? owner.index : null;
}

export interface WorldPoint {
  x: number;
  y: number;
  z: number;
}

/** 3D center coordinate for a 5x5 grid cell */
export function getCellWorldPosition(row: number, col: number): WorldPoint {
  return {
    x: (col - 2) * BOARD_3D.cellSize,
    y: BOARD_3D.deckY,
    z: (row - 2) * BOARD_3D.cellSize,
  };
}

/**
 * 3D world position for locked tokens sitting in a neat 2x2 formation
 * INSIDE their own colored outer 'X' Home cell on the 5x5 grid.
 */
export function getHomeSocketWorldPosition(playerIndex: number, slotIndex: number): WorldPoint {
  const startCell = PLAYERS_CONFIG[playerIndex].startCell;
  const center = getCellWorldPosition(startCell.row, startCell.col);
  const col = slotIndex % 2;
  const row = Math.floor(slotIndex / 2);
  const dx = col === 0 ? -0.34 : 0.34;
  const dz = row === 0 ? -0.34 : 0.34;
  return { x: center.x + dx, y: BOARD_3D.deckY, z: center.z + dz };
}

/**
 * 3D world position for each player's corner Avatar + Personal Dice Tray
 * matching the official Page 1 layout:
 * - P0 Red:   Top-Left
 * - P1 Green: Top-Right
 * - P2 Yellow: Bottom-Right
 * - P3 Blue:  Bottom-Left
 */
export function getCornerHudSlotWorldPosition(playerIndex: number): {
  avatarPos: WorldPoint;
  dicePos: WorldPoint;
} {
  const outerX = 4.38;
  const innerX = 4.38;
  const topZ = -2.42;
  const botZ = 2.42;
  switch (playerIndex) {
    case 0: // Red: Top-Left
      return {
        avatarPos: { x: -outerX, y: BOARD_3D.diceTrayY, z: topZ },
        dicePos: { x: -innerX, y: BOARD_3D.diceTrayY, z: -1.18 },
      };
    case 1: // Green: Top-Right
      return {
        avatarPos: { x: outerX, y: BOARD_3D.diceTrayY, z: topZ },
        dicePos: { x: innerX, y: BOARD_3D.diceTrayY, z: -1.18 },
      };
    case 2: // Yellow: Bottom-Right
      return {
        avatarPos: { x: outerX, y: BOARD_3D.diceTrayY, z: botZ },
        dicePos: { x: innerX, y: BOARD_3D.diceTrayY, z: 1.18 },
      };
    case 3: // Blue: Bottom-Left
    default:
      return {
        avatarPos: { x: -outerX, y: BOARD_3D.diceTrayY, z: botZ },
        dicePos: { x: -innerX, y: BOARD_3D.diceTrayY, z: 1.18 },
      };
  }
}

export function getDiceTrayWorldPosition(playerIndex: number): WorldPoint {
  return getCornerHudSlotWorldPosition(playerIndex).dicePos;
}
