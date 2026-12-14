import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOARD_3D, GAME_RULES, PLAYERS_CONFIG } from '../config/gameConfig';
import {
  WorldPoint,
  getCellCoordForProgress,
  getCellWorldPosition,
  getDiceTrayWorldPosition,
  getHomeSocketWorldPosition,
  getOwnerOfStartXCell,
  isCenterCell,
  isInnerSafeCell,
  isSafeXCell,
} from '../engine/boardPath';
import { GameState, LegalMove } from '../engine/gameEngine';
import {
  DiceMeshBundle,
  PawnMeshBundle,
  createBoardBaseAssembly,
  createCaptureRingMesh,
  createDiceMesh,
  createGridCellsSharedAssets,
  createPawnMesh,
  getDiceQuaternionForValue,
} from './models';

export interface ActiveRollAnimation {
  id: number;
  playerIndex: number;
  targetValue: number;
  startTime: number;
  durationMs: number;
}

export interface ActiveMoveAnimation {
  id: number;
  tokenId: string;
  playerIndex: number;
  waypoints: WorldPoint[];
  startTime: number;
  stepDurationMs: number;
}

export interface ActiveCaptureAnimation {
  id: number;
  tokenId: string;
  playerIndex: number;
  from: WorldPoint;
  to: WorldPoint;
  startTime: number;
  highlightMs: number;
  durationMs: number;
}

interface ChangaPoSceneProps {
  gameState: GameState;
  legalMoves: LegalMove[];
  rollAnim: ActiveRollAnimation | null;
  moveAnim: ActiveMoveAnimation | null;
  captureAnims: ActiveCaptureAnimation[];
  isPaused: boolean;
  onSelectToken: (tokenId: string) => void;
  onTapActiveDice: (playerIndex: number) => void;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _qStart = new THREE.Quaternion();
const _qEnd = new THREE.Quaternion();
const _qSpin = new THREE.Quaternion();
const _eulerSpin = new THREE.Euler();
const _pointerNdc = new THREE.Vector2();

function computeSlotOffsets(count: number, radius: number): [number, number][] {
  if (count <= 1) return [[0, 0]];
  if (count === 2) {
    return [
      [-radius * 0.72, 0],
      [radius * 0.72, 0],
    ];
  }
  if (count === 3) {
    return [
      [0, -radius * 0.78],
      [-radius * 0.78, radius * 0.62],
      [radius * 0.78, radius * 0.62],
    ];
  }
  const out: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.PI / 4;
    out.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return out;
}

function getCameraFovForAspect(aspect: number): number {
  return aspect < 0.85 ? 40 : 35;
}

function getCameraDistanceForViewport(width: number, height: number): number {
  const aspect = width / Math.max(1, height);
  const fovRad = THREE.MathUtils.degToRad(getCameraFovForAspect(aspect));
  const tanHalfV = Math.tan(fovRad / 2);

  // Reserve space for edge-mounted 4-player control bars (56px sides, 62px top/bottom)
  const sideHudReserve = width < 640 ? 114 : 128;
  const vertHudReserve = height < 500 ? 114 : 128;
  const safeW = Math.max(160, width - sideHudReserve);
  const safeH = Math.max(160, height - vertHudReserve);

  const boardSpanW = 10.9;
  const boardSpanH = 7.9;

  const dWidth = (boardSpanW * height) / (2 * tanHalfV * safeW);
  const dHeight = (boardSpanH * height) / (2 * tanHalfV * safeH);
  return Math.max(dWidth, dHeight);
}

export const ChangaPoScene: React.FC<ChangaPoSceneProps> = ({
  gameState,
  legalMoves,
  rollAnim,
  moveAnim,
  captureAnims,
  isPaused,
  onSelectToken,
  onTapActiveDice,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef(gameState);
  stateRef.current = gameState;

  const legalMovesRef = useRef(legalMoves);
  legalMovesRef.current = legalMoves;

  const rollAnimRef = useRef(rollAnim);
  rollAnimRef.current = rollAnim;

  const moveAnimRef = useRef(moveAnim);
  moveAnimRef.current = moveAnim;

  const captureAnimsRef = useRef(captureAnims);
  captureAnimsRef.current = captureAnims;

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  const onSelectTokenRef = useRef(onSelectToken);
  onSelectTokenRef.current = onSelectToken;

  const onTapActiveDiceRef = useRef(onTapActiveDice);
  onTapActiveDiceRef.current = onTapActiveDice;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe5e7eb);

    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    const initAspect = initW / initH;

    const camera = new THREE.PerspectiveCamera(
      getCameraFovForAspect(initAspect),
      initAspect,
      0.5,
      140
    );
    const baseDir = new THREE.Vector3(0, 1.85, 0.42).normalize();
    const initDist = getCameraDistanceForViewport(initW, initH);
    camera.position.copy(baseDir).multiplyScalar(initDist);
    camera.lookAt(0, 0.15, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const glCtx = renderer.getContext();
    const dbgExt = glCtx.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      glCtx.getParameter(dbgExt ? dbgExt.UNMASKED_RENDERER_WEBGL : glCtx.RENDERER) || ''
    );
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    let envTarget: THREE.WebGLRenderTarget | null = null;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      pmremGenerator.dispose();
    } catch {
      // Fallback lighting handles shading if PMREM float textures are unsupported
    }

    // 3-point studio lighting rig
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.3);
    keyLight.position.set(7.5, 14, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -7.8;
    keyLight.shadow.camera.right = 7.8;
    keyLight.shadow.camera.top = 7.8;
    keyLight.shadow.camera.bottom = -7.8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.45);
    rimLight.position.set(-7, 8, -8);
    scene.add(rimLight);

    // Build tabletop, wooden/gold frame, 5x5 black grid bed, corner avatars & dice trays
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const boardBase = createBoardBaseAssembly(maxAniso);
    scene.add(boardBase.group);

    // Build all 25 cells matching Official GDD Page 1:
    // 4 colored outer 'X' homes, 4 inner '◎' safe zones, 1 golden center Trophy 'X', 16 cream cells
    const gridAssets = createGridCellsSharedAssets(maxAniso);
    const gridGroup = new THREE.Group();
    for (let row = 0; row < GAME_RULES.gridSize; row++) {
      for (let col = 0; col < GAME_RULES.gridSize; col++) {
        const coord = { row, col };
        const ownerIdx = getOwnerOfStartXCell(coord);

        let cellMaterials = gridAssets.normalCellMaterials;
        if (ownerIdx !== null) {
          cellMaterials = gridAssets.startHomeXMaterialsByPlayer[ownerIdx];
        } else if (isInnerSafeCell(coord)) {
          cellMaterials = gridAssets.innerSafeCellMaterials;
        } else if (isCenterCell(coord)) {
          cellMaterials = gridAssets.centerWinnerMaterials;
        }

        const cellMesh = new THREE.Mesh(gridAssets.cellGeo, cellMaterials);
        const cellWorld = getCellWorldPosition(row, col);
        cellMesh.position.set(cellWorld.x, BOARD_3D.deckY - 0.016, cellWorld.z);
        cellMesh.receiveShadow = true;
        cellMesh.userData = { row, col };
        gridGroup.add(cellMesh);
      }
    }
    scene.add(gridGroup);

    // Capture shockwave ring mesh
    const captureRing = createCaptureRingMesh();
    scene.add(captureRing.mesh);

    // Build 16 3D Pawn Meshes positioned initially inside their own colored 'X' Home cell
    const pawnMap = new Map<string, PawnMeshBundle>();
    const clickableTargets: THREE.Object3D[] = [...boardBase.diceTrays];

    for (const player of PLAYERS_CONFIG) {
      for (let slot = 0; slot < GAME_RULES.tokensPerPlayer; slot++) {
        const tokenId = `${player.id}-t${slot}`;
        const pawn = createPawnMesh(player.index, tokenId);
        const startPos = getHomeSocketWorldPosition(player.index, slot);
        pawn.group.position.set(startPos.x, startPos.y, startPos.z);
        pawn.group.scale.setScalar(0.62);
        scene.add(pawn.group);
        pawnMap.set(tokenId, pawn);
        clickableTargets.push(pawn.hitMesh);
      }
    }

    // Build 4 Corner Personal 3D Dice Cubes
    const diceBundles: DiceMeshBundle[] = [];
    for (const player of PLAYERS_CONFIG) {
      const bundle = createDiceMesh(player.index);
      const trayPos = getDiceTrayWorldPosition(player.index);
      bundle.group.position.set(trayPos.x, trayPos.y + BOARD_3D.diceSize / 2, trayPos.z);
      bundle.group.quaternion.copy(getDiceQuaternionForValue(1, player.index));
      scene.add(bundle.group);
      diceBundles.push(bundle);
      clickableTargets.push(bundle.hitMesh);
    }

    // Victory 3D Confetti Particles
    const confettiCount = 72;
    const confettiGeo = new THREE.BoxGeometry(0.18, 0.04, 0.28);
    const confettiColors = [0xdc2626, 0x16a34a, 0xeab308, 0x2563eb, 0xfbbf24, 0xffffff];
    const confettiMeshes: {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      rx: number;
      ry: number;
    }[] = [];
    const confettiMats = confettiColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.2 })
    );
    const confettiGroup = new THREE.Group();
    confettiGroup.visible = false;
    scene.add(confettiGroup);

    for (let i = 0; i < confettiCount; i++) {
      const mat = confettiMats[i % confettiMats.length];
      const mesh = new THREE.Mesh(confettiGeo, mat);
      confettiGroup.add(mesh);
      confettiMeshes.push({
        mesh,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 3.5 + Math.random() * 5.0,
        vz: (Math.random() - 0.5) * 4.5,
        rx: (Math.random() - 0.5) * 8,
        ry: (Math.random() - 0.5) * 8,
      });
    }

    // Victory 3D Firework Bursts
    const fireworkGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const fireworkMats = [0xfef08a, 0xf87171, 0x4ade80, 0x60a5fa].map(
      (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95 })
    );
    const fireworkGroup = new THREE.Group();
    fireworkGroup.visible = false;
    scene.add(fireworkGroup);

    const fireworkSparks: {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      age: number;
      life: number;
      origin: THREE.Vector3;
    }[] = [];

    const burstOrigins = [
      new THREE.Vector3(0, 3.2, 0),
      new THREE.Vector3(-2.6, 2.8, -2.2),
      new THREE.Vector3(2.6, 2.9, -2.2),
      new THREE.Vector3(-2.4, 2.7, 2.2),
      new THREE.Vector3(2.4, 2.8, 2.2),
    ];

    for (let b = 0; b < 3; b++) {
      const origin = burstOrigins[b % burstOrigins.length];
      const mat = fireworkMats[b % fireworkMats.length];
      for (let s = 0; s < 14; s++) {
        const theta = (s / 14) * Math.PI * 2;
        const phi = ((s % 3) - 1) * 0.55;
        const speed = 2.1 + (s % 4) * 0.45;
        const mesh = new THREE.Mesh(fireworkGeo, mat);
        fireworkGroup.add(mesh);
        fireworkSparks.push({
          mesh,
          vx: Math.cos(theta) * Math.cos(phi) * speed,
          vy: Math.sin(phi) * speed + 1.2,
          vz: Math.sin(theta) * Math.cos(phi) * speed,
          age: -b * 0.45,
          life: 1.35,
          origin,
        });
      }
    }

    let victoryActive = false;

    // Gentle clamped OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.15, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = 0.85;
    controls.minAzimuthAngle = -0.35;
    controls.maxAzimuthAngle = 0.35;
    controls.update();

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Proceed cleanly to render loop
      }
    }

    let targetCameraDist = initDist;
    let userDraggingCamera = false;
    controls.addEventListener('start', () => {
      userDraggingCamera = true;
    });

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.fov = getCameraFovForAspect(aspect);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      targetCameraDist = getCameraDistanceForViewport(w, h);
      if (!userDraggingCamera) {
        camera.position.copy(baseDir).multiplyScalar(targetCameraDist);
        controls.update();
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('orientationchange', handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;
    let downTime = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (isPausedRef.current) return;
      const distMoved = Math.hypot(e.clientX - downX, e.clientY - downY);
      const elapsed = performance.now() - downTime;
      if (distMoved > 14 || elapsed > 450) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      if (hits.length === 0) return;

      const curState = stateRef.current;

      if (curState.turnPhase === 'SELECT_TOKEN') {
        const legalIds = new Set(legalMovesRef.current.map((m) => m.tokenId));
        for (const hit of hits) {
          const tid = hit.object.userData?.tokenId as string | undefined;
          if (tid && legalIds.has(tid)) {
            onSelectTokenRef.current(tid);
            return;
          }
        }
      }

      if (curState.turnPhase === 'IDLE_TO_ROLL') {
        for (const hit of hits) {
          const dPlayer =
            (hit.object.userData?.dicePlayerIndex as number | undefined) ??
            (hit.object.userData?.diceTrayPlayerIndex as number | undefined);
          if (dPlayer !== undefined && dPlayer === curState.currentPlayerIndex) {
            onTapActiveDiceRef.current(dPlayer);
            return;
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    let activeRollHandledId = -1;
    let rollStartQuat = new THREE.Quaternion();
    let rollSpinAxes = { x: 1, y: 1, z: 1 };

    let lastMovingTokenId: string | null = null;
    const landingBounceMap = new Map<string, number>();

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 50);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 50);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 65);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const animate = () => {
      if (disposed) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const nowMs = performance.now();

      const curState = stateRef.current;
      const curLegalIds = new Set(legalMovesRef.current.map((m) => m.tokenId));
      const curMoveAnim = moveAnimRef.current;
      const curRollAnim = rollAnimRef.current;
      const curCaptures = captureAnimsRef.current;

      if (lastMovingTokenId && (!curMoveAnim || curMoveAnim.tokenId !== lastMovingTokenId)) {
        landingBounceMap.set(lastMovingTokenId, nowMs);
        lastMovingTokenId = null;
      }
      if (curMoveAnim) {
        lastMovingTokenId = curMoveAnim.tokenId;
      }

      if (!userDraggingCamera) {
        const curLen = camera.position.length();
        const nextLen = THREE.MathUtils.damp(curLen, targetCameraDist, 8, dt);
        if (Math.abs(nextLen - curLen) > 0.001) {
          camera.position.normalize().multiplyScalar(nextLen);
        }
      }
      controls.update();

      // 1. Update Corner Personal 3D Dice Cubes (only active players visible)
      for (let p = 0; p < PLAYERS_CONFIG.length; p++) {
        const diceBundle = diceBundles[p];
        const isActivePlayer = curState.activePlayerIndices.includes(p);
        diceBundle.group.visible = isActivePlayer;
        if (!isActivePlayer) continue;

        const trayPos = getDiceTrayWorldPosition(p);
        const restY = trayPos.y + BOARD_3D.diceSize / 2;

        if (curRollAnim && curRollAnim.playerIndex === p) {
          if (activeRollHandledId !== curRollAnim.id) {
            activeRollHandledId = curRollAnim.id;
            rollStartQuat.copy(diceBundle.group.quaternion);
            rollSpinAxes = {
              x: (Math.random() > 0.5 ? 1 : -1) * (3.2 + Math.random() * 1.5),
              y: (Math.random() > 0.5 ? 1 : -1) * (2.6 + Math.random() * 1.5),
              z: (Math.random() > 0.5 ? 1 : -1) * (3.0 + Math.random() * 1.5),
            };
          }

          const t = Math.min(1, (nowMs - curRollAnim.startTime) / curRollAnim.durationMs);
          const bounceHeight =
            t < 0.55
              ? Math.sin((t / 0.55) * Math.PI) * 1.45
              : t < 0.85
                ? Math.sin(((t - 0.55) / 0.3) * Math.PI) * 0.45
                : Math.sin(((t - 0.85) / 0.15) * Math.PI) * 0.14;

          diceBundle.group.position.set(trayPos.x, restY + bounceHeight, trayPos.z);

          _qEnd.copy(getDiceQuaternionForValue(curRollAnim.targetValue, p));
          if (t < 0.72) {
            const spinPhase = t / 0.72;
            _eulerSpin.set(
              rollSpinAxes.x * Math.PI * 2 * spinPhase,
              rollSpinAxes.y * Math.PI * 2 * spinPhase,
              rollSpinAxes.z * Math.PI * 2 * spinPhase
            );
            _qSpin.setFromEuler(_eulerSpin);
            diceBundle.group.quaternion.copy(rollStartQuat).premultiply(_qSpin);
          } else {
            const settleT = THREE.MathUtils.smoothstep((t - 0.72) / 0.28, 0, 1);
            _eulerSpin.set(
              rollSpinAxes.x * Math.PI * 2,
              rollSpinAxes.y * Math.PI * 2,
              rollSpinAxes.z * Math.PI * 2
            );
            _qSpin.setFromEuler(_eulerSpin);
            _qStart.copy(rollStartQuat).premultiply(_qSpin);
            diceBundle.group.quaternion.copy(_qStart).slerp(_qEnd, settleT);
          }
          diceBundle.group.scale.setScalar(1.06);
        } else {
          const displayVal = curState.lastRolls[p] ?? 1;
          _qEnd.copy(getDiceQuaternionForValue(displayVal, p));
          diceBundle.group.quaternion.slerp(_qEnd, 1 - Math.exp(-16 * dt));

          const isActiveIdle =
            curState.currentPlayerIndex === p && curState.turnPhase === 'IDLE_TO_ROLL';
          const idleHover = isActiveIdle ? 0.08 + Math.sin(elapsed * 4.5) * 0.05 : 0;
          const targetScale = isActiveIdle ? 1.07 + Math.sin(elapsed * 4.5) * 0.03 : 0.96;

          diceBundle.group.position.x = trayPos.x;
          diceBundle.group.position.z = trayPos.z;
          diceBundle.group.position.y = THREE.MathUtils.damp(
            diceBundle.group.position.y,
            restY + idleHover,
            12,
            dt
          );
          diceBundle.group.scale.setScalar(
            THREE.MathUtils.damp(diceBundle.group.scale.x, targetScale, 12, dt)
          );
        }
      }

      // 2. Capture shockwave ring & grouping stationary active tokens per cell
      const cellBuckets = new Map<string, string[]>();
      const finishedList: string[] = [];
      const captureMap = new Map<string, ActiveCaptureAnimation>();
      for (const c of curCaptures) {
        captureMap.set(c.tokenId, c);
      }

      if (curCaptures.length > 0) {
        const primaryCap = curCaptures[0];
        const ringElapsed = Math.max(0, nowMs - primaryCap.startTime);
        const ringDur = primaryCap.highlightMs + 220;
        if (ringElapsed <= ringDur) {
          const rt = ringElapsed / ringDur;
          captureRing.mesh.visible = true;
          captureRing.mesh.position.set(
            primaryCap.from.x,
            primaryCap.from.y + 0.025,
            primaryCap.from.z
          );
          captureRing.mesh.scale.setScalar(0.55 + rt * 1.9);
          captureRing.material.opacity = (1 - rt) * 0.92;
        } else {
          captureRing.mesh.visible = false;
        }
      } else {
        captureRing.mesh.visible = false;
      }

      for (const token of curState.tokens) {
        if (curMoveAnim && curMoveAnim.tokenId === token.id) continue;
        if (captureMap.has(token.id)) continue;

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

      // 3. Update active 3D Pawn Meshes and hide inactive players' pawns
      const activeTokenIds = new Set(curState.tokens.map((t) => t.id));
      pawnMap.forEach((pawn, tid) => {
        if (!activeTokenIds.has(tid)) {
          pawn.group.visible = false;
          pawn.haloMesh.visible = false;
        }
      });

      for (const token of curState.tokens) {
        const pawn = pawnMap.get(token.id);
        if (!pawn) continue;
        pawn.group.visible = true;

        const isSelectable =
          curState.turnPhase === 'SELECT_TOKEN' && curLegalIds.has(token.id);
        pawn.haloMesh.visible = isSelectable;
        if (isSelectable) {
          const pulse = 1 + Math.sin(elapsed * 7) * 0.14;
          pawn.haloMesh.scale.setScalar(pulse);
        }

        // Case A: Active cell-by-cell hopping animation
        if (curMoveAnim && curMoveAnim.tokenId === token.id) {
          const totalSteps = Math.max(1, curMoveAnim.waypoints.length - 1);
          const totalDur = totalSteps * curMoveAnim.stepDurationMs;
          const rawElapsed = Math.max(0, nowMs - curMoveAnim.startTime);
          const clampedElapsed = Math.min(rawElapsed, totalDur);
          const stepIndex = Math.min(
            totalSteps - 1,
            Math.floor(clampedElapsed / curMoveAnim.stepDurationMs)
          );
          const localT =
            clampedElapsed >= totalDur
              ? 1
              : (clampedElapsed - stepIndex * curMoveAnim.stepDurationMs) /
                curMoveAnim.stepDurationMs;

          const pA = curMoveAnim.waypoints[stepIndex];
          const pB = curMoveAnim.waypoints[stepIndex + 1];
          const easeT = THREE.MathUtils.smoothstep(localT, 0, 1);

          const x = THREE.MathUtils.lerp(pA.x, pB.x, easeT);
          const z = THREE.MathUtils.lerp(pA.z, pB.z, easeT);
          const baseY = THREE.MathUtils.lerp(pA.y, pB.y, easeT);
          const hopY = Math.sin(localT * Math.PI) * 0.68;

          pawn.group.position.set(x, baseY + hopY, z);
          pawn.group.rotation.y += dt * 4.2;
          const stretch = 1 + Math.sin(localT * Math.PI) * 0.12;
          pawn.group.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
          continue;
        }

        // Case B: Captured token brief impact highlight + return arc to its 'X' Home
        const cap = captureMap.get(token.id);
        if (cap) {
          const capElapsed = Math.max(0, nowMs - cap.startTime);
          if (capElapsed < cap.highlightMs) {
            const ht = capElapsed / cap.highlightMs;
            pawn.group.position.set(
              cap.from.x,
              cap.from.y + Math.sin(ht * Math.PI) * 0.22,
              cap.from.z
            );
            pawn.group.rotation.y += dt * 16;
            const pulseS = 0.9 + Math.sin(ht * Math.PI * 2) * 0.16;
            pawn.group.scale.setScalar(pulseS);
          } else {
            const t = Math.min(1, (capElapsed - cap.highlightMs) / cap.durationMs);
            const x = THREE.MathUtils.lerp(cap.from.x, cap.to.x, t);
            const z = THREE.MathUtils.lerp(cap.from.z, cap.to.z, t);
            const baseY = THREE.MathUtils.lerp(cap.from.y, cap.to.y, t);
            const arcY = Math.sin(t * Math.PI) * 2.25;
            pawn.group.position.set(x, baseY + arcY, z);
            pawn.group.rotation.y += dt * 12;
            pawn.group.scale.setScalar(0.75);
          }
          continue;
        }

        // Case C: Resting inside 'X' Home, on board cell, or at Golden Center Trophy
        let targetX = 0;
        let targetY: number = BOARD_3D.deckY;
        let targetZ = 0;
        let targetScale = 1.0;

        if (token.progress === GAME_RULES.homeProgress) {
          const sock = getHomeSocketWorldPosition(token.playerIndex, token.slotIndex);
          targetX = sock.x;
          targetY = sock.y;
          targetZ = sock.z;
          targetScale = 0.62;
        } else if (token.progress === GAME_RULES.goalProgress) {
          const center = getCellWorldPosition(2, 2);
          const idx = finishedList.indexOf(token.id);
          const offsets = computeSlotOffsets(finishedList.length, 0.36);
          const [ox, oz] = offsets[Math.max(0, idx)] ?? [0, 0];
          targetX = center.x + ox;
          targetY = center.y;
          targetZ = center.z + oz;
          targetScale = finishedList.length > 4 ? 0.58 : 0.7;
        } else {
          const coord = getCellCoordForProgress(token.playerIndex, token.progress);
          if (coord) {
            const cellWorld = getCellWorldPosition(coord.row, coord.col);
            const bucket = cellBuckets.get(`${coord.row}-${coord.col}`) ?? [token.id];
            const idx = bucket.indexOf(token.id);
            const onStartXCell = isSafeXCell(coord);
            const spreadRadius = bucket.length > 1 ? (onStartXCell ? 0.16 : 0.28) : 0;
            const offsets = computeSlotOffsets(bucket.length, spreadRadius);
            const [ox, oz] = offsets[Math.max(0, idx)] ?? [0, 0];
            targetX = cellWorld.x + ox;
            targetY = cellWorld.y;
            targetZ = cellWorld.z + oz;
            targetScale = onStartXCell
              ? 0.72
              : bucket.length > 2
                ? 0.7
                : bucket.length === 2
                  ? 0.82
                  : 0.96;
          }
        }

        if (isSelectable) {
          targetY += 0.12 + Math.sin(elapsed * 6.5) * 0.08;
        }

        pawn.group.position.x = THREE.MathUtils.damp(pawn.group.position.x, targetX, 14, dt);
        pawn.group.position.y = THREE.MathUtils.damp(pawn.group.position.y, targetY, 14, dt);
        pawn.group.position.z = THREE.MathUtils.damp(pawn.group.position.z, targetZ, 14, dt);
        pawn.group.rotation.y = THREE.MathUtils.damp(pawn.group.rotation.y, 0, 10, dt);

        const bounceStart = landingBounceMap.get(token.id);
        if (bounceStart !== undefined) {
          const bt = (nowMs - bounceStart) / 260;
          if (bt >= 1) {
            landingBounceMap.delete(token.id);
          } else {
            const squash = Math.sin(bt * Math.PI * 2) * (1 - bt) * 0.22;
            const sy = targetScale * (1 - squash);
            const sxz = targetScale * (1 + squash * 0.6);
            pawn.group.scale.set(sxz, sy, sxz);
            continue;
          }
        }

        const curS = pawn.group.scale.x;
        const nextS = THREE.MathUtils.damp(curS, targetScale, 12, dt);
        pawn.group.scale.setScalar(nextS);
      }

      // 4. 3D Victory Confetti + Fireworks Celebration
      if (curState.turnPhase === 'GAME_OVER') {
        if (!victoryActive) {
          victoryActive = true;
          confettiGroup.visible = true;
          fireworkGroup.visible = true;
          for (const c of confettiMeshes) {
            c.mesh.position.set(
              (Math.random() - 0.5) * 1.2,
              BOARD_3D.deckY + 0.4,
              (Math.random() - 0.5) * 1.2
            );
            c.vy = 4.0 + Math.random() * 5.0;
          }
        }

        for (const c of confettiMeshes) {
          c.mesh.position.x += c.vx * dt;
          c.mesh.position.y += c.vy * dt;
          c.mesh.position.z += c.vz * dt;
          c.vy -= 5.8 * dt;
          c.mesh.rotation.x += c.rx * dt;
          c.mesh.rotation.y += c.ry * dt;
          if (c.mesh.position.y < BOARD_3D.deckY) {
            c.mesh.position.set(
              (Math.random() - 0.5) * 1.2,
              BOARD_3D.deckY + 0.4,
              (Math.random() - 0.5) * 1.2
            );
            c.vy = 4.2 + Math.random() * 4.5;
          }
        }

        for (const spark of fireworkSparks) {
          spark.age += dt;
          if (spark.age < 0) {
            spark.mesh.visible = false;
            continue;
          }
          if (spark.age > spark.life) {
            spark.age = 0;
          }
          const t = spark.age / spark.life;
          spark.mesh.visible = true;
          spark.mesh.position.set(
            spark.origin.x + spark.vx * spark.age,
            spark.origin.y + spark.vy * spark.age - 1.8 * spark.age * spark.age,
            spark.origin.z + spark.vz * spark.age
          );
          spark.mesh.scale.setScalar(Math.max(0.05, 1.15 - t * 1.05));
        }
      } else if (victoryActive) {
        victoryActive = false;
        confettiGroup.visible = false;
        fireworkGroup.visible = false;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        frameId = requestAnimationFrame(animate);
      }
    };

    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('orientationchange', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      boardBase.disposables.forEach((d) => d.dispose());
      gridAssets.disposables.forEach((d) => d.dispose());
      captureRing.disposables.forEach((d) => d.dispose());
      pawnMap.forEach((p) => p.disposables.forEach((d) => d.dispose()));
      diceBundles.forEach((b) => b.disposables.forEach((d) => d.dispose()));
      confettiGeo.dispose();
      confettiMats.forEach((m) => m.dispose());
      fireworkGeo.dispose();
      fireworkMats.forEach((m) => m.dispose());
      envTarget?.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full relative" />;
};
