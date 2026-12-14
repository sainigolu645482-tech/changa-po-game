export type PlayerSide = 'top' | 'right' | 'bottom' | 'left';
export type LanguageCode = 'en' | 'hi';
export type PlayerCount = 2 | 3 | 4;

export function getActivePlayerIndices(count: PlayerCount): number[] {
  if (count === 2) return [0, 2]; // Opposite sides: Red (Left) vs Yellow (Right)
  if (count === 3) return [0, 1, 2]; // 3 sides: Red (Left), Green (Top), Yellow (Right)
  return [0, 1, 2, 3]; // All 4 sides
}

export interface CellCoord {
  row: number;
  col: number;
}

export interface PlayerColorTheme {
  nameEn: string;
  nameHi: string;
  primary: string;
  primaryHex: number;
  lightHex: number;
  softBg: string;
  border: string;
  ring: string;
  text: string;
  contrastText: string;
}

export interface PlayerConfig {
  index: number;
  id: string;
  labelEn: string;
  labelHi: string;
  shortLabel: string;
  side: PlayerSide;
  /** CSS rotation in degrees so edge controls face each player around the phone */
  rotationDeg: 0 | 90 | 180 | -90;
  startCell: CellCoord;
  goalGuardCell: CellCoord;
  outerStartOffset: number;
  innerStartOffset: number;
  colors: PlayerColorTheme;
}

export const GAME_RULES = {
  gridSize: 5,
  tokensPerPlayer: 4,
  homeProgress: -1,
  innerStartProgress: 16,
  innerEndProgress: 23,
  innerLoopLength: 8,
  goalProgress: 24,
  /** Changa Po dice outcomes: 1, 2, 3, 5, and 9 */
  diceValues: [1, 2, 3, 5, 9] as readonly number[],
  /** Exact 100.00% (10,000 bps) weights: 1 (29.33%), 2 (35.34%), 3 (29.33%), 5 (3.00%), 9 (3.00%) */
  diceWeights: [2933, 3534, 2933, 300, 300] as readonly number[],
  /** Only 1 or 5 releases a token from its starting 'X' home */
  releaseFromHomeRolls: [1, 5] as readonly number[],
  /** Rolling 5 or 9 grants 1 bonus turn */
  extraTurnRolls: [5, 9] as readonly number[],
  /** Cutting an opponent token grants 1 bonus turn */
  bonusTurnOnCapture: true,
  /** Getting a token to the center golden Winner 'X' grants 1 bonus turn (unless winning) */
  bonusTurnOnFinish: true,
} as const;

export const BOARD_3D = {
  cellSize: 1.32,
  boardWidth: 10.6,
  boardDepth: 7.5,
  boardThickness: 0.44,
  deckY: 0.36,
  diceTrayY: 0.362,
  diceSize: 0.8,
  pawnScale: 1.0,
} as const;

export const TIMING_CONFIG = {
  rollAnimationMs: 620,
  stepMoveMs: 145,
  captureReturnMs: 360,
  noMovePauseMs: 580,
} as const;

export const CENTER_CELL: CellCoord = { row: 2, col: 2 };

/** 4 outer colored 'X' Starting Safe Homes */
export const SAFE_X_CELLS: readonly CellCoord[] = [
  { row: 2, col: 0 }, // Red (Left)
  { row: 0, col: 2 }, // Green (Top)
  { row: 2, col: 4 }, // Yellow (Right)
  { row: 4, col: 2 }, // Blue (Bottom)
];

/** 4 inner concentric-circle Safe Zones ('◎') directly in front of each player's home */
export const SAFE_INNER_CELLS: readonly CellCoord[] = [
  { row: 2, col: 1 }, // Red inner safe cell
  { row: 1, col: 2 }, // Green inner safe cell
  { row: 2, col: 3 }, // Yellow inner safe cell
  { row: 3, col: 2 }, // Blue inner safe cell
];

/**
 * Official GDD Player Positions & Clockwise Turn Order:
 * Player 1: Red (Left / Top-Left corner avatar & dice)
 * Player 2: Green (Top / Top-Right corner avatar & dice)
 * Player 3: Yellow (Right / Bottom-Right corner avatar & dice)
 * Player 4: Blue (Bottom / Bottom-Left corner avatar & dice)
 */
export const PLAYERS_CONFIG: readonly PlayerConfig[] = [
  {
    index: 0,
    id: 'p1',
    labelEn: 'Red',
    labelHi: 'लाल',
    shortLabel: 'P1',
    side: 'left',
    rotationDeg: 90,
    startCell: { row: 2, col: 0 },
    goalGuardCell: { row: 2, col: 1 },
    outerStartOffset: 12,
    innerStartOffset: 2,
    colors: {
      nameEn: 'Red',
      nameHi: 'लाल',
      primary: '#DC2626',
      primaryHex: 0xdc2626,
      lightHex: 0xfef2f2,
      softBg: '#FEF2F2',
      border: '#FCA5A5',
      ring: 'rgba(220, 38, 38, 0.38)',
      text: '#991B1B',
      contrastText: '#FFFFFF',
    },
  },
  {
    index: 1,
    id: 'p2',
    labelEn: 'Green',
    labelHi: 'हरा',
    shortLabel: 'P2',
    side: 'top',
    rotationDeg: 180,
    startCell: { row: 0, col: 2 },
    goalGuardCell: { row: 1, col: 2 },
    outerStartOffset: 8,
    innerStartOffset: 4,
    colors: {
      nameEn: 'Green',
      nameHi: 'हरा',
      primary: '#16A34A',
      primaryHex: 0x16a34a,
      lightHex: 0xf0fdf4,
      softBg: '#F0FDF4',
      border: '#86EFAC',
      ring: 'rgba(22, 163, 74, 0.38)',
      text: '#166534',
      contrastText: '#FFFFFF',
    },
  },
  {
    index: 2,
    id: 'p3',
    labelEn: 'Yellow',
    labelHi: 'पीला',
    shortLabel: 'P3',
    side: 'right',
    rotationDeg: -90,
    startCell: { row: 2, col: 4 },
    goalGuardCell: { row: 2, col: 3 },
    outerStartOffset: 4,
    innerStartOffset: 6,
    colors: {
      nameEn: 'Yellow',
      nameHi: 'पीला',
      primary: '#EAB308',
      primaryHex: 0xeab308,
      lightHex: 0xfefce8,
      softBg: '#FEFCE8',
      border: '#FDE047',
      ring: 'rgba(234, 179, 8, 0.42)',
      text: '#854D0E',
      contrastText: '#111827',
    },
  },
  {
    index: 3,
    id: 'p4',
    labelEn: 'Blue',
    labelHi: 'नीला',
    shortLabel: 'P4',
    side: 'bottom',
    rotationDeg: 0,
    startCell: { row: 4, col: 2 },
    goalGuardCell: { row: 3, col: 2 },
    outerStartOffset: 0,
    innerStartOffset: 0,
    colors: {
      nameEn: 'Blue',
      nameHi: 'नीला',
      primary: '#2563EB',
      primaryHex: 0x2563eb,
      lightHex: 0xeff6ff,
      softBg: '#EFF6FF',
      border: '#93C5FD',
      ring: 'rgba(37, 99, 235, 0.38)',
      text: '#1E40AF',
      contrastText: '#FFFFFF',
    },
  },
];
