import * as THREE from 'three';
import { PLAYERS_CONFIG } from '../config/gameConfig';

/** Warm neutral studio tabletop surface */
export function createCleanTableTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
  grad.addColorStop(0, '#F3F4F6');
  grad.addColorStop(1, '#D1D5DB');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Rich warm wooden + gold Ludo-style outer board frame matching Official GDD Page 1 */
export function createWoodBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm honey-amber wood base
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#D9A76A');
  grad.addColorStop(0.5, '#C58B4B');
  grad.addColorStop(1, '#B37435');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal wood grain streaks
  ctx.strokeStyle = 'rgba(110, 62, 18, 0.14)';
  ctx.lineWidth = 2;
  for (let y = 8; y < size; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.3, y + 3, size * 0.7, y - 3, size, y + 1);
    ctx.stroke();
  }

  // Crisp golden inner trim
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Warm cream/ivory ordinary path cell texture (#FBF4E1) */
export function createNormalCellTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FBF4E1';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(180, 150, 95, 0.28)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Colored Outer 'X' Starting Safe Home cell texture:
 * Red (Left), Green (Top), Yellow (Right), Blue (Bottom) with crisp black diagonal 'X'.
 */
export function createStartHomeXCellTexture(
  playerIndex: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const player = PLAYERS_CONFIG[playerIndex];
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = player.colors.primary;
  ctx.fillRect(0, 0, size, size);

  // Subtle inner frame highlight for crisp depth
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  // Bold corner-to-corner black 'X'
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 28;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, size);
  ctx.moveTo(size, 0);
  ctx.lineTo(0, size);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Inner Safe Zone '◎' cell texture (double concentric ring symbol)
 * placed on (2,1), (1,2), (2,3), and (3,2).
 */
export function createInnerSafeZoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FBF4E1';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(180, 150, 95, 0.28)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  const cx = size / 2;
  const cy = size / 2;

  // Outer bullseye circle
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(cx, cy, 138, 0, Math.PI * 2);
  ctx.stroke();

  // Inner bullseye ring + subtle fill
  ctx.fillStyle = '#F5E7C4';
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();

  // Center pin dot
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Center (2,2) Golden Winner 'X' Trophy box texture matching Official GDD Page 1.
 */
export function createCenterWinnerTrophyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, 340);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.65, '#FACC15');
  grad.addColorStop(1, '#D97706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Diagonal black 'X'
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 26;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, size);
  ctx.moveTo(size, 0);
  ctx.lineTo(0, size);
  ctx.stroke();

  // Centered Golden Trophy emblem with crisp dark outline
  ctx.save();
  ctx.translate(size / 2, size / 2 + 10);

  // Handles
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(-96, -54, 42, Math.PI * 0.5, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(96, -54, 42, -Math.PI * 0.55, Math.PI * 0.5);
  ctx.stroke();

  // Cup bowl
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-88, -110);
  ctx.lineTo(88, -110);
  ctx.quadraticCurveTo(86, 12, 0, 32);
  ctx.quadraticCurveTo(-86, 12, -88, -110);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stem & Base
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-20, 30, 40, 56);
  ctx.strokeRect(-20, 30, 40, 56);

  ctx.fillStyle = '#B45309';
  ctx.fillRect(-68, 86, 136, 32);
  ctx.strokeRect(-68, 86, 136, 32);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Corner Player Avatar plaque texture (Red Top-Left, Green Top-Right, Yellow Bottom-Right, Blue Bottom-Left).
 */
export function createCornerAvatarTexture(
  playerIndex: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const player = PLAYERS_CONFIG[playerIndex];
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = player.colors.primary;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  // Clean player silhouette icon
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(size / 2, 92, 36, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(56, 212);
  ctx.quadraticCurveTo(56, 144, size / 2, 144);
  ctx.quadraticCurveTo(size - 56, 144, size - 56, 212);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
