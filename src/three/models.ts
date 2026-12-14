import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BOARD_3D, GAME_RULES, PLAYERS_CONFIG } from '../config/gameConfig';
import { getCornerHudSlotWorldPosition } from '../engine/boardPath';
import {
  createCenterWinnerTrophyTexture,
  createCleanTableTexture,
  createCornerAvatarTexture,
  createInnerSafeZoneTexture,
  createNormalCellTexture,
  createStartHomeXCellTexture,
  createWoodBoardTexture,
} from './textures';

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

export interface BoardBaseAssemblyResult {
  group: THREE.Group;
  diceTrays: THREE.Mesh[];
  disposables: { dispose: () => void }[];
}

/**
 * Creates the studio tabletop, warm wooden & gold elevated Changa Po board slab,
 * crisp dark 5x5 grid bed, 4 corner Player Avatar plaques, and 4 personal 3D dice trays.
 */
export function createBoardBaseAssembly(maxAnisotropy: number): BoardBaseAssemblyResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const diceTrays: THREE.Mesh[] = [];

  // 1. Studio tabletop surface
  const tableTex = createCleanTableTexture(maxAnisotropy);
  disposables.push(tableTex);
  const tableGeo = new THREE.PlaneGeometry(60, 60);
  const tableMat = new THREE.MeshStandardMaterial({
    map: tableTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  const tableMesh = new THREE.Mesh(tableGeo, tableMat);
  tableMesh.rotation.x = -Math.PI / 2;
  tableMesh.position.y = -0.16;
  tableMesh.receiveShadow = true;
  group.add(tableMesh);
  disposables.push(tableGeo, tableMat);

  // 2. Elevated warm wooden/gold 3D Changa Po board slab (flat top surface strictly at y = 0.310)
  const woodTex = createWoodBoardTexture(maxAnisotropy);
  disposables.push(woodTex);

  const boardShape = createRoundedRectShape(
    BOARD_3D.boardWidth - 0.28,
    BOARD_3D.boardDepth - 0.28,
    0.56
  );
  const boardExtrude = new THREE.ExtrudeGeometry(boardShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.14,
    bevelSegments: 4,
  });
  boardExtrude.rotateX(-Math.PI / 2);
  boardExtrude.computeVertexNormals();

  const boardMat = new THREE.MeshPhysicalMaterial({
    map: woodTex,
    color: 0xffffff,
    roughness: 0.38,
    metalness: 0.08,
    clearcoat: 0.4,
    clearcoatRoughness: 0.22,
  });
  const boardMesh = new THREE.Mesh(boardExtrude, boardMat);
  boardMesh.position.y = 0.09;
  boardMesh.castShadow = true;
  boardMesh.receiveShadow = true;
  group.add(boardMesh);
  disposables.push(boardExtrude, boardMat);

  // Dark walnut plinth under the wooden board slab
  const skirtShape = createRoundedRectShape(
    BOARD_3D.boardWidth + 0.04,
    BOARD_3D.boardDepth + 0.04,
    0.66
  );
  const skirtExtrude = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.12,
    bevelEnabled: false,
  });
  skirtExtrude.rotateX(-Math.PI / 2);
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.55,
    metalness: 0.12,
  });
  const skirtMesh = new THREE.Mesh(skirtExtrude, skirtMat);
  skirtMesh.position.y = -0.15;
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);
  disposables.push(skirtExtrude, skirtMat);

  // 3. Crisp dark (#0F172A) 5x5 grid bed strictly ABOVE boardMesh (y = 0.310..0.342)
  const deckSpan = BOARD_3D.cellSize * GAME_RULES.gridSize;
  const gridBedGeo = new THREE.BoxGeometry(deckSpan + 0.16, 0.032, deckSpan + 0.16);
  const gridBedMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.06,
  });
  const gridBed = new THREE.Mesh(gridBedGeo, gridBedMat);
  gridBed.position.y = 0.326;
  gridBed.receiveShadow = true;
  group.add(gridBed);
  disposables.push(gridBedGeo, gridBedMat);

  // 4. Four Corner Player Avatar Plaques + Personal 3D Dice Trays (matching GDD Page 1)
  const avatarGeo = new RoundedBoxGeometry(0.96, 0.032, 0.96, 2, 0.02);
  const avatarSideMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.35,
    metalness: 0.25,
  });
  disposables.push(avatarGeo, avatarSideMat);

  const trayRimGeo = new THREE.CylinderGeometry(0.58, 0.62, 0.044, 32);
  const trayFeltGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.018, 32);
  const trayFeltMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.55,
    metalness: 0.02,
  });
  disposables.push(trayRimGeo, trayFeltGeo, trayFeltMat);

  for (const player of PLAYERS_CONFIG) {
    const slot = getCornerHudSlotWorldPosition(player.index);

    // Corner Avatar Plaque
    const avatarTex = createCornerAvatarTexture(player.index, maxAnisotropy);
    const avatarTopMat = new THREE.MeshStandardMaterial({
      map: avatarTex,
      roughness: 0.35,
      metalness: 0.05,
    });
    const avatarMesh = new THREE.Mesh(avatarGeo, [
      avatarSideMat,
      avatarSideMat,
      avatarTopMat,
      avatarSideMat,
      avatarSideMat,
      avatarSideMat,
    ]);
    avatarMesh.position.set(slot.avatarPos.x, 0.327, slot.avatarPos.z);
    avatarMesh.castShadow = true;
    avatarMesh.receiveShadow = true;
    group.add(avatarMesh);
    disposables.push(avatarTex, avatarTopMat);

    // Corner Personal Dice Tray
    const trayRimMat = new THREE.MeshStandardMaterial({
      color: player.colors.primaryHex,
      roughness: 0.38,
      metalness: 0.12,
    });
    const trayRim = new THREE.Mesh(trayRimGeo, trayRimMat);
    trayRim.position.set(slot.dicePos.x, BOARD_3D.diceTrayY - 0.029, slot.dicePos.z);
    trayRim.castShadow = true;
    trayRim.receiveShadow = true;
    group.add(trayRim);

    const trayFelt = new THREE.Mesh(trayFeltGeo, trayFeltMat);
    trayFelt.position.set(slot.dicePos.x, BOARD_3D.diceTrayY - 0.009, slot.dicePos.z);
    trayFelt.receiveShadow = true;
    trayFelt.userData = { diceTrayPlayerIndex: player.index };
    group.add(trayFelt);
    diceTrays.push(trayFelt);

    disposables.push(trayRimMat);
  }

  return { group, diceTrays, disposables };
}

export interface GridCellsSharedAssets {
  cellGeo: THREE.BoxGeometry;
  normalCellMaterials: THREE.Material[];
  innerSafeCellMaterials: THREE.Material[];
  centerWinnerMaterials: THREE.Material[];
  startHomeXMaterialsByPlayer: THREE.Material[][];
  disposables: { dispose: () => void }[];
}

/**
 * Shared geometry & materials for all 25 cells of the 5x5 Official GDD Board:
 * - 16 warm cream normal path tiles
 * - 4 colored outer 'X' Starting Safe Homes (Red, Green, Yellow, Blue)
 * - 4 inner '◎' Safe Zones
 * - 1 Center Golden Winner 'X' Trophy box
 */
export function createGridCellsSharedAssets(maxAnisotropy: number): GridCellsSharedAssets {
  const tileSpan = BOARD_3D.cellSize - 0.06;
  const tileHeight = 0.032;
  const cellGeo = new THREE.BoxGeometry(tileSpan, tileHeight, tileSpan);
  const disposables: { dispose: () => void }[] = [cellGeo];

  const sideMat = new THREE.MeshPhysicalMaterial({
    color: 0xe7dcc2,
    roughness: 0.42,
    metalness: 0.02,
  });
  disposables.push(sideMat);

  const normalTex = createNormalCellTexture(maxAnisotropy);
  const normalTopMat = new THREE.MeshPhysicalMaterial({
    map: normalTex,
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.25,
    clearcoatRoughness: 0.24,
  });
  disposables.push(normalTex, normalTopMat);

  const innerSafeTex = createInnerSafeZoneTexture(maxAnisotropy);
  const innerSafeTopMat = new THREE.MeshPhysicalMaterial({
    map: innerSafeTex,
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.04,
    clearcoat: 0.3,
    clearcoatRoughness: 0.22,
  });
  disposables.push(innerSafeTex, innerSafeTopMat);

  const centerTex = createCenterWinnerTrophyTexture(maxAnisotropy);
  const centerTopMat = new THREE.MeshPhysicalMaterial({
    map: centerTex,
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0.22,
    clearcoat: 0.55,
    clearcoatRoughness: 0.16,
  });
  disposables.push(centerTex, centerTopMat);

  const startHomeXMaterialsByPlayer: THREE.Material[][] = [];
  for (const player of PLAYERS_CONFIG) {
    const startTex = createStartHomeXCellTexture(player.index, maxAnisotropy);
    const startTopMat = new THREE.MeshPhysicalMaterial({
      map: startTex,
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.04,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });
    disposables.push(startTex, startTopMat);
    startHomeXMaterialsByPlayer.push([sideMat, sideMat, startTopMat, sideMat, sideMat, sideMat]);
  }

  return {
    cellGeo,
    normalCellMaterials: [sideMat, sideMat, normalTopMat, sideMat, sideMat, sideMat],
    innerSafeCellMaterials: [sideMat, sideMat, innerSafeTopMat, sideMat, sideMat, sideMat],
    centerWinnerMaterials: [sideMat, sideMat, centerTopMat, sideMat, sideMat, sideMat],
    startHomeXMaterialsByPlayer,
    disposables,
  };
}

export interface PawnMeshBundle {
  group: THREE.Group;
  haloMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  disposables: { dispose: () => void }[];
}

export function createPawnMesh(playerIndex: number, tokenId: string): PawnMeshBundle {
  const player = PLAYERS_CONFIG[playerIndex];
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.29, 0.05),
    new THREE.Vector2(0.25, 0.12),
    new THREE.Vector2(0.16, 0.22),
    new THREE.Vector2(0.11, 0.38),
    new THREE.Vector2(0.15, 0.45),
    new THREE.Vector2(0.12, 0.49),
    new THREE.Vector2(0.2, 0.58),
    new THREE.Vector2(0.22, 0.67),
    new THREE.Vector2(0.18, 0.76),
    new THREE.Vector2(0.09, 0.82),
    new THREE.Vector2(0.0, 0.84),
  ];

  const bodyGeo = new THREE.LatheGeometry(profile, 28);
  bodyGeo.computeVertexNormals();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: player.colors.primaryHex,
    roughness: 0.18,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const baseRingGeo = new THREE.TorusGeometry(0.28, 0.022, 10, 28);
  baseRingGeo.rotateX(Math.PI / 2);
  const baseRingMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.45,
    metalness: 0.15,
  });
  const baseRingMesh = new THREE.Mesh(baseRingGeo, baseRingMat);
  baseRingMesh.position.y = 0.02;
  group.add(baseRingMesh);

  const capGeo = new THREE.SphereGeometry(0.088, 16, 12);
  capGeo.scale(1, 0.55, 1);
  const capMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.15,
    metalness: 0.05,
    clearcoat: 0.9,
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = 0.82;
  group.add(capMesh);

  const haloGeo = new THREE.RingGeometry(0.32, 0.44, 32);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({
    color: player.colors.primaryHex,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.y = 0.015;
  haloMesh.visible = false;
  group.add(haloMesh);

  const hitGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.95, 12);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.475;
  hitMesh.userData = { tokenId, playerIndex };
  group.add(hitMesh);

  disposables.push(
    bodyGeo,
    bodyMat,
    baseRingGeo,
    baseRingMat,
    capGeo,
    capMat,
    haloGeo,
    haloMat,
    hitGeo,
    hitMat
  );

  return { group, haloMesh, hitMesh, disposables };
}

export interface DiceMeshBundle {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  disposables: { dispose: () => void }[];
}

type FaceDirection = '+y' | '+x' | '+z' | '-z' | '-x' | '-y';

const FACE_PIP_LAYOUTS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.23, -0.23],
    [0.23, 0.23],
  ],
  3: [
    [-0.24, -0.24],
    [0, 0],
    [0.24, 0.24],
  ],
  5: [
    [-0.24, -0.24],
    [0.24, -0.24],
    [0, 0],
    [-0.24, 0.24],
    [0.24, 0.24],
  ],
  9: [
    [-0.26, -0.26],
    [0, -0.26],
    [0.26, -0.26],
    [-0.26, 0],
    [0, 0],
    [0.26, 0],
    [-0.26, 0.26],
    [0, 0.26],
    [0.26, 0.26],
  ],
};

/**
 * Changa Po Dice Faces: [1, 2, 3, 5, 9] (secondary 2 on -z face).
 */
const FACE_MAPPING: { value: number; dir: FaceDirection; pipColor: number }[] = [
  { value: 1, dir: '+y', pipColor: 0xdc2626 },
  { value: 2, dir: '+x', pipColor: 0x111827 },
  { value: 3, dir: '+z', pipColor: 0x111827 },
  { value: 2, dir: '-z', pipColor: 0x111827 },
  { value: 5, dir: '-x', pipColor: 0xd97706 },
  { value: 9, dir: '-y', pipColor: 0xd97706 },
];

export function createDiceMesh(playerIndex: number): DiceMeshBundle {
  const s = BOARD_3D.diceSize;
  const half = s / 2;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const cubeGeo = new RoundedBoxGeometry(s, s, s, 4, s * 0.16);
  const cubeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const cubeMesh = new THREE.Mesh(cubeGeo, cubeMat);
  cubeMesh.castShadow = true;
  cubeMesh.receiveShadow = true;
  group.add(cubeMesh);
  disposables.push(cubeGeo, cubeMat);

  const standardPipGeo = new THREE.CylinderGeometry(s * 0.088, s * 0.088, 0.024, 18);
  const ninePipGeo = new THREE.CylinderGeometry(s * 0.068, s * 0.068, 0.024, 16);
  const bigOnePipGeo = new THREE.CylinderGeometry(s * 0.135, s * 0.135, 0.026, 20);
  disposables.push(standardPipGeo, ninePipGeo, bigOnePipGeo);

  for (const face of FACE_MAPPING) {
    const pipMat = new THREE.MeshStandardMaterial({
      color: face.pipColor,
      roughness: 0.3,
      metalness: 0.15,
    });
    disposables.push(pipMat);

    const pipGeo = face.value === 1 ? bigOnePipGeo : face.value === 9 ? ninePipGeo : standardPipGeo;

    const faceGroup = new THREE.Group();
    const coords = FACE_PIP_LAYOUTS[face.value];
    for (const [u, v] of coords) {
      const pip = new THREE.Mesh(pipGeo, pipMat);
      pip.position.set(u * s, 0, v * s);
      faceGroup.add(pip);
    }

    switch (face.dir) {
      case '+y':
        faceGroup.position.set(0, half - 0.004, 0);
        break;
      case '-y':
        faceGroup.rotation.x = Math.PI;
        faceGroup.position.set(0, -(half - 0.004), 0);
        break;
      case '+x':
        faceGroup.rotation.z = -Math.PI / 2;
        faceGroup.position.set(half - 0.004, 0, 0);
        break;
      case '-x':
        faceGroup.rotation.z = Math.PI / 2;
        faceGroup.position.set(-(half - 0.004), 0, 0);
        break;
      case '+z':
        faceGroup.rotation.x = Math.PI / 2;
        faceGroup.position.set(0, 0, half - 0.004);
        break;
      case '-z':
        faceGroup.rotation.x = -Math.PI / 2;
        faceGroup.position.set(0, 0, -(half - 0.004));
        break;
    }

    group.add(faceGroup);
  }

  const hitGeo = new THREE.SphereGeometry(s * 0.92, 12, 10);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.userData = { dicePlayerIndex: playerIndex };
  group.add(hitMesh);
  disposables.push(hitGeo, hitMat);

  return { group, hitMesh, disposables };
}

export interface CaptureRingBundle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  disposables: { dispose: () => void }[];
}

export function createCaptureRingMesh(): CaptureRingBundle {
  const geo = new THREE.RingGeometry(0.28, 0.44, 32);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.visible = false;
  return { mesh, material, disposables: [geo, material] };
}

const _euler = new THREE.Euler();
const _yawQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * Returns the exact quaternion so the rolled dice value (1,2,3,5,9) faces straight UP (+Y),
 * oriented cleanly toward each player's seat.
 */
export function getDiceQuaternionForValue(value: number, playerIndex: number): THREE.Quaternion {
  const q = new THREE.Quaternion();
  switch (value) {
    case 1:
      _euler.set(0, 0, 0);
      break;
    case 2:
      _euler.set(0, 0, Math.PI / 2);
      break;
    case 3:
      _euler.set(-Math.PI / 2, 0, 0);
      break;
    case 5:
      _euler.set(0, 0, -Math.PI / 2);
      break;
    case 9:
    default:
      _euler.set(Math.PI, 0, 0);
      break;
  }
  q.setFromEuler(_euler);

  // Align face reading cleanly with each side: Red(Left), Green(Top), Yellow(Right), Blue(Bottom)
  const playerYaw =
    playerIndex === 0
      ? -Math.PI / 2
      : playerIndex === 1
        ? Math.PI
        : playerIndex === 2
          ? Math.PI / 2
          : 0;
  _yawQuat.setFromAxisAngle(_upAxis, playerYaw);
  q.premultiply(_yawQuat);
  return q;
}
