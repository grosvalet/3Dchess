import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import type { BoardTheme, CameraPreset } from '../i18n/translations';
import {
  applyPieceReactionPose,
  createChessPiece,
  createSharedPieceMaterials,
  type PieceRig,
  type SharedPieceMaterials,
} from './pieceFactory';
import {
  createBoardTextures,
  createContactShadowTexture,
  createCoordinateLabelTexture,
} from './textures';

export interface BoardPieceEntry {
  square: Square;
  type: PieceSymbol;
  color: Color;
}

export interface ChessSceneHandle {
  triggerPieceReaction: (square: Square) => void;
  triggerPieceTypeReaction: (type: PieceSymbol) => void;
  animateMove: (move: Move) => void;
}

interface ChessScene3DProps {
  pieces: BoardPieceEntry[];
  selectedSquare: Square | null;
  legalTargets: Square[];
  captureTargets: Square[];
  lastMove: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  boardTheme: BoardTheme;
  cameraPreset: CameraPreset;
  cameraPresetTrigger: number;
  onSquareClick: (square: Square) => void;
  onPieceTouched: (square: Square, type: PieceSymbol, color: Color) => void;
}

interface ActiveReaction {
  square: Square;
  elapsed: number;
  duration: number;
}

interface ActiveMoveAnim {
  rig: PieceRig;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  toSquare: Square;
  elapsed: number;
  duration: number;
  isKnight: boolean;
  isPawn: boolean;
}

interface ActiveCaptureAnim {
  rig: PieceRig;
  elapsed: number;
  duration: number;
  knockDir: THREE.Vector3;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

function squareToWorld(sq: Square, out: THREE.Vector3): THREE.Vector3 {
  const col = sq.charCodeAt(0) - 97; // 'a' -> 0
  const rank = parseInt(sq[1], 10); // '1' -> 1, '8' -> 8
  const row = 8 - rank; // rank 8 -> row 0, rank 1 -> row 7
  out.set(col - 3.5, 0, row - 3.5);
  return out;
}

function getResponsiveFov(aspect: number): number {
  if (aspect < 0.65) return 44;
  if (aspect < 1.15) return 42;
  return 38;
}

const BOARD_FRAMING_SAMPLES = [
  new THREE.Vector3(-4.6, 0, -4.6),
  new THREE.Vector3(4.6, 0, -4.6),
  new THREE.Vector3(-4.6, 0, 4.6),
  new THREE.Vector3(4.6, 0, 4.6),
  new THREE.Vector3(0, 1.55, -3.5),
  new THREE.Vector3(0, 1.55, 3.5),
  new THREE.Vector3(-3.5, 1.4, -3.5),
  new THREE.Vector3(3.5, 1.4, -3.5),
  new THREE.Vector3(-3.5, 1.4, 3.5),
  new THREE.Vector3(3.5, 1.4, 3.5),
];

function classifyDevice(width: number, aspect: number): 'phone' | 'tablet' | 'desktop' {
  if (width < 640) return 'phone';
  if (width < 960 && aspect < 1.35) return 'tablet';
  return 'desktop';
}

/**
 * Projects the chessboard bounding corners and back-rank piece tops from the target
 * camera pose and computes the exact setViewOffset Y shift for each device class:
 * - Phone (<640px): comfortable upper-middle framing (~19% top margin)
 * - Tablet (<960px & portrait/square): lifted right below controls (~2% top margin)
 * - Desktop PC (>=960px or wide landscape): big & centered inside the viewport
 */
function applyBoardTopFraming(
  camera: THREE.PerspectiveCamera,
  camPos: THREE.Vector3,
  camTarget: THREE.Vector3,
  width: number,
  height: number
): void {
  const safeW = Math.max(width, 1);
  const safeH = Math.max(height, 1);
  const aspect = safeW / safeH;
  const device = classifyDevice(safeW, aspect);

  const probe = new THREE.PerspectiveCamera(getResponsiveFov(aspect), aspect, 0.1, 140);
  probe.position.copy(camPos);
  probe.lookAt(camTarget);
  probe.updateMatrixWorld();
  probe.updateProjectionMatrix();

  let maxNdcY = -Infinity;
  let minNdcY = Infinity;
  const projected = new THREE.Vector3();
  for (const pt of BOARD_FRAMING_SAMPLES) {
    projected.copy(pt).project(probe);
    if (projected.y > maxNdcY) maxNdcY = projected.y;
    if (projected.y < minNdcY) minNdcY = projected.y;
  }

  let offsetY = 0;
  if (device === 'desktop') {
    // On desktop PC, center the entire board vertically inside the canvas
    const midNdcY = (maxNdcY + minNdcY) / 2;
    offsetY = Math.round(((-0.04 - midNdcY) / 2) * safeH);
  } else {
    const desiredTopPct = device === 'phone' ? 0.19 : 0.02;
    const desiredMaxNdcY = 1 - 2 * desiredTopPct;
    const deltaNdcY = Math.max(0, desiredMaxNdcY - maxNdcY);
    offsetY = Math.round((deltaNdcY / 2) * safeH);
  }

  camera.aspect = aspect;
  camera.fov = getResponsiveFov(aspect);
  if (offsetY !== 0) {
    camera.setViewOffset(safeW, safeH, 0, offsetY, safeW, safeH);
  } else {
    camera.clearViewOffset();
  }
}

function getPresetCameraPos(
  preset: CameraPreset,
  aspect = 1.4,
  viewportWidth = 1280
): { pos: THREE.Vector3; target: THREE.Vector3; maxDistance: number } {
  const safeAspect = Math.max(aspect, 0.35);
  const portraitT = THREE.MathUtils.clamp((1.15 - safeAspect) / 0.65, 0, 1);
  const device = classifyDevice(viewportWidth, safeAspect);
  const isTablet = device === 'tablet';
  const isDesktop = device === 'desktop';

  const target = new THREE.Vector3(0, 0, 0);
  const dir = new THREE.Vector3();
  let halfBoardWidth = isTablet
    ? THREE.MathUtils.lerp(6.45, 6.35, portraitT)
    : isDesktop
    ? 5.15
    : THREE.MathUtils.lerp(5.6, 5.5, portraitT);
  let nearExtent = 4.6;

  switch (preset) {
    case 'white': {
      const y = isDesktop ? 9.5 : THREE.MathUtils.lerp(10.0, 13.6, portraitT);
      const z = isDesktop ? 8.5 : THREE.MathUtils.lerp(8.4, 6.2, portraitT);
      dir.set(0, y, z).normalize();
      break;
    }
    case 'black': {
      const y = isDesktop ? 9.5 : THREE.MathUtils.lerp(10.0, 13.6, portraitT);
      const z = isDesktop ? -8.5 : -THREE.MathUtils.lerp(8.4, 6.2, portraitT);
      dir.set(0, y, z).normalize();
      break;
    }
    case 'top': {
      dir.set(0, 12.8, 0.75).normalize();
      halfBoardWidth = isTablet ? 6.3 : isDesktop ? 5.0 : 5.5;
      nearExtent = 1.0;
      break;
    }
    case 'cinema': {
      const y = THREE.MathUtils.lerp(7.4, 11.0, portraitT);
      const xz = THREE.MathUtils.lerp(7.8, 6.8, portraitT);
      dir.set(xz, y, xz).normalize();
      target.set(0, 0.1, 0);
      halfBoardWidth = isTablet ? 7.4 : isDesktop ? 6.0 : 6.7;
      nearExtent = 5.2;
      break;
    }
  }

  const fovRad = THREE.MathUtils.degToRad(getResponsiveFov(safeAspect));
  const tanHalfV = Math.tan(fovRad / 2);
  const tanHalfH = tanHalfV * safeAspect;

  const sinPitch = dir.y;
  const cosPitch = Math.sqrt(Math.max(0, 1 - sinPitch * sinPitch));

  const minDistH = halfBoardWidth / tanHalfH + nearExtent * cosPitch;
  const vFill = isTablet ? 0.66 : isDesktop ? 1.16 : 0.76;
  const minDistV = (nearExtent * sinPitch + 0.55) / (vFill * tanHalfV) + nearExtent * cosPitch;

  const finalDist = Math.max(isTablet ? 15.6 : isDesktop ? 13.0 : 13.6, minDistH, minDistV);
  const pos = target.clone().addScaledVector(dir, finalDist);

  return {
    pos,
    target,
    maxDistance: Math.max(24, finalDist * 1.45),
  };
}

// Pre-allocated scratch helpers outside render loop (zero GC)
const _tmpVec = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const ChessScene3D = forwardRef<ChessSceneHandle, ChessScene3DProps>(function ChessScene3D(
  {
    pieces,
    selectedSquare,
    legalTargets,
    captureTargets,
    lastMove,
    checkSquare,
    boardTheme,
    cameraPreset,
    cameraPresetTrigger,
    onSquareClick,
    onPieceTouched,
  },
  ref
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Store latest callbacks/props in refs so WebGL scene never tears down
  const callbacksRef = useRef({ onSquareClick, onPieceTouched });
  callbacksRef.current = { onSquareClick, onPieceTouched };
  const presetRef = useRef<CameraPreset>(cameraPreset);
  presetRef.current = cameraPreset;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    pieceGroup: THREE.Group;
    highlightGroup: THREE.Group;
    pieceMats: SharedPieceMaterials;
    rigsBySquare: Map<Square, PieceRig>;
    lightSquareMat: THREE.MeshStandardMaterial;
    darkSquareMat: THREE.MeshStandardMaterial;
    frameMat: THREE.MeshStandardMaterial;
    trimMat: THREE.MeshStandardMaterial;
    activeReactions: Map<Square, ActiveReaction>;
    activeMoves: ActiveMoveAnim[];
    activeCaptures: ActiveCaptureAnim[];
    cameraGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null;
    texturesToDispose: THREE.Texture[];
    pendingMove: Move | null;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    triggerPieceReaction(square: Square) {
      const ctx = sceneRefs.current;
      if (!ctx) return;
      const rig = ctx.rigsBySquare.get(square);
      if (!rig) return;
      ctx.activeReactions.set(square, {
        square,
        elapsed: 0,
        duration: rig.pieceType === 'q' ? 1.15 : rig.pieceType === 'r' ? 0.95 : 0.85,
      });
    },
    triggerPieceTypeReaction(type: PieceSymbol) {
      const ctx = sceneRefs.current;
      if (!ctx) return;
      // Prefer a white piece of that type on the board so the user sees it front and center
      let targetSq: Square | null = null;
      for (const [sq, rig] of ctx.rigsBySquare.entries()) {
        if (rig.pieceType === type) {
          targetSq = sq;
          if (rig.color === 'w') break;
        }
      }
      if (targetSq) {
        const rig = ctx.rigsBySquare.get(targetSq);
        if (rig) {
          ctx.activeReactions.set(targetSq, {
            square: targetSq,
            elapsed: 0,
            duration: type === 'q' ? 1.15 : type === 'r' ? 0.95 : 0.85,
          });
        }
      }
    },
    animateMove(move: Move) {
      const ctx = sceneRefs.current;
      if (!ctx) return;
      ctx.pendingMove = move;
    },
  }));

  // 1. Initialize Three.js WebGLRenderer, studio lighting, board geometry once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight, false);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x161d2b);
    scene.fog = new THREE.FogExp2(0x161d2b, 0.011);

    // Mandatory studio environment reflection on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const initWidth = container.clientWidth || window.innerWidth;
    const initHeight = container.clientHeight || window.innerHeight;
    const aspect = initWidth / Math.max(initHeight, 1);
    const camera = new THREE.PerspectiveCamera(getResponsiveFov(aspect), aspect, 0.1, 140);
    const initialCam = getPresetCameraPos('white', aspect, initWidth);
    applyBoardTopFraming(camera, initialCam.pos, initialCam.target, initWidth, initHeight);
    camera.position.copy(initialCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initialCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 5.4;
    controls.maxDistance = initialCam.maxDistance;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.14;
    controls.update();

    // Three-point studio lighting rig with warm/cool contrast
    const hemiLight = new THREE.HemisphereLight(0xb2cef5, 0x3b2a1c, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1da, 1.85);
    keyLight.position.set(7.5, 13.5, 6.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bc2ff, 0.65);
    rimLight.position.set(-8, 6.5, -8.5);
    scene.add(rimLight);

    // Expansive studio table floor seamless into horizon fog
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1b2333,
      roughness: 0.78,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.52;
    floor.receiveShadow = true;
    scene.add(floor);

    const contactTex = createContactShadowTexture();
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(12.2, 12.2),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -0.49;
    scene.add(contactPlane);

    // Board textures & materials
    const maxAniso = isSoftwareGl ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const initialTex = createBoardTextures('walnut', maxAniso);

    const lightSquareMat = new THREE.MeshStandardMaterial({
      map: initialTex.lightMap,
      roughness: initialTex.palette.roughLight,
      metalness: 0.05,
    });
    const darkSquareMat = new THREE.MeshStandardMaterial({
      map: initialTex.darkMap,
      roughness: initialTex.palette.roughDark,
      metalness: 0.08,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      map: initialTex.frameMap,
      roughness: 0.36,
      metalness: 0.12,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: initialTex.palette.trimHex,
      roughness: 0.24,
      metalness: 0.86,
    });

    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    // Grand sculpted board plinth & bevelled frame
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.36, 9.2), frameMat);
    plinth.position.y = -0.24;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    boardGroup.add(plinth);

    const subBase = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.14, 8.5), frameMat);
    subBase.position.y = -0.45;
    boardGroup.add(subBase);

    // Gilded inlay strips framing the 8x8 playing field
    const inlayGeoH = new THREE.BoxGeometry(8.14, 0.04, 0.07);
    const inlayGeoV = new THREE.BoxGeometry(0.07, 0.04, 8.14);
    [-4.035, 4.035].forEach((offset) => {
      const barH = new THREE.Mesh(inlayGeoH, trimMat);
      barH.position.set(0, -0.04, offset);
      boardGroup.add(barH);

      const barV = new THREE.Mesh(inlayGeoV, trimMat);
      barV.position.set(offset, -0.04, 0);
      boardGroup.add(barV);
    });

    // 64 inlaid board squares (clickable for raycasting)
    const squareGeo = new THREE.BoxGeometry(0.992, 0.12, 0.992);
    const squareMeshes: THREE.Mesh[] = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const isLight = (row + col) % 2 === 0;
        const sqMesh = new THREE.Mesh(squareGeo, isLight ? lightSquareMat : darkSquareMat);
        sqMesh.position.set(col - 3.5, -0.06, row - 3.5);
        sqMesh.receiveShadow = true;
        const sqName = `${FILES[col]}${8 - row}` as Square;
        sqMesh.userData.square = sqName;
        sqMesh.userData.isBoardSquare = true;
        boardGroup.add(sqMesh);
        squareMeshes.push(sqMesh);
      }
    }

    // Engraved algebraic coordinates on the wooden frame border
    const coordTextures: THREE.Texture[] = [];
    const coordPlaneGeo = new THREE.PlaneGeometry(0.32, 0.32);
    for (let i = 0; i < 8; i++) {
      // Files A-H (both White & Black sides)
      const fileTex = createCoordinateLabelTexture(FILES[i].toUpperCase(), '#d8ba7c', maxAniso);
      coordTextures.push(fileTex);
      const fileMat = new THREE.MeshBasicMaterial({
        map: fileTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });

      const southLabel = new THREE.Mesh(coordPlaneGeo, fileMat);
      southLabel.rotation.x = -Math.PI / 2;
      southLabel.position.set(i - 3.5, -0.055, 4.32);
      boardGroup.add(southLabel);

      const northLabel = new THREE.Mesh(coordPlaneGeo, fileMat);
      northLabel.rotation.x = -Math.PI / 2;
      northLabel.rotation.z = Math.PI;
      northLabel.position.set(i - 3.5, -0.055, -4.32);
      boardGroup.add(northLabel);

      // Ranks 1-8 (left & right borders)
      const rankTex = createCoordinateLabelTexture(String(8 - i), '#d8ba7c', maxAniso);
      coordTextures.push(rankTex);
      const rankMat = new THREE.MeshBasicMaterial({
        map: rankTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });

      const westLabel = new THREE.Mesh(coordPlaneGeo, rankMat);
      westLabel.rotation.x = -Math.PI / 2;
      westLabel.position.set(-4.32, -0.055, i - 3.5);
      boardGroup.add(westLabel);

      const eastLabel = new THREE.Mesh(coordPlaneGeo, rankMat);
      eastLabel.rotation.x = -Math.PI / 2;
      eastLabel.rotation.z = Math.PI;
      eastLabel.position.set(4.32, -0.055, i - 3.5);
      boardGroup.add(eastLabel);
    }

    const highlightGroup = new THREE.Group();
    scene.add(highlightGroup);

    const pieceGroup = new THREE.Group();
    scene.add(pieceGroup);

    const pieceMats = createSharedPieceMaterials();

    const stateObj = {
      scene,
      renderer,
      camera,
      controls,
      pieceGroup,
      highlightGroup,
      pieceMats,
      rigsBySquare: new Map<Square, PieceRig>(),
      lightSquareMat,
      darkSquareMat,
      frameMat,
      trimMat,
      activeReactions: new Map<Square, ActiveReaction>(),
      activeMoves: [] as ActiveMoveAnim[],
      activeCaptures: [] as ActiveCaptureAnim[],
      cameraGoal: null as { pos: THREE.Vector3; target: THREE.Vector3 } | null,
      texturesToDispose: [
        contactTex,
        initialTex.lightMap,
        initialTex.darkMap,
        initialTex.frameMap,
        ...coordTextures,
      ],
      pendingMove: null as Move | null,
    };
    sceneRefs.current = stateObj;

    // Cancel scripted camera transition immediately if user drags camera
    const onControlStart = () => {
      stateObj.cameraGoal = null;
    };
    controls.addEventListener('start', onControlStart);

    // Raycasting interaction (click vs drag detection)
    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;
    let lastHoverTime = 0;

    const getIntersectedSquare = (clientX: number, clientY: number): { square: Square; hitPiece: boolean } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);

      // 1. Check piece proxies first for generous vertical touch target
      const pieceProxies: THREE.Object3D[] = [];
      for (const rig of stateObj.rigsBySquare.values()) {
        for (const child of rig.root.children) {
          if (child.userData.isPieceProxy) {
            pieceProxies.push(child);
          }
        }
      }
      const pieceHits = raycaster.intersectObjects(pieceProxies, false);
      if (pieceHits.length > 0) {
        const sq = pieceHits[0].object.parent?.userData.square as Square | undefined;
        if (sq) return { square: sq, hitPiece: true };
      }

      // 2. Fallback to board squares
      const sqHits = raycaster.intersectObjects(squareMeshes, false);
      if (sqHits.length > 0) {
        const sq = sqHits[0].object.userData.square as Square | undefined;
        if (sq) return { square: sq, hitPiece: false };
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 8) return; // User was orbiting camera
      const hit = getIntersectedSquare(e.clientX, e.clientY);
      if (!hit) return;

      const rig = stateObj.rigsBySquare.get(hit.square);
      if (rig) {
        callbacksRef.current.onPieceTouched(hit.square, rig.pieceType, rig.color);
      }
      callbacksRef.current.onSquareClick(hit.square);
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 60) return;
      lastHoverTime = now;
      const hit = getIntersectedSquare(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // Resize listener + ResizeObserver (handles tablet split-screen, dock collapse, & orientation changes)
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      const nextAspect = w / h;
      const framed = getPresetCameraPos(presetRef.current, nextAspect, w);
      applyBoardTopFraming(camera, framed.pos, framed.target, w, h);
      renderer.setSize(w, h, false);

      controls.maxDistance = framed.maxDistance;
      stateObj.cameraGoal = { pos: framed.pos, target: framed.target };
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation loop with software-WebGL fenceSync pacing
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);

      // Smooth damped camera preset transitions
      if (stateObj.cameraGoal) {
        const lambda = 5.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, stateObj.cameraGoal.pos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, stateObj.cameraGoal.pos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, stateObj.cameraGoal.pos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, stateObj.cameraGoal.target.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, stateObj.cameraGoal.target.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, stateObj.cameraGoal.target.z, lambda, dt);

        if (camera.position.distanceTo(stateObj.cameraGoal.pos) < 0.04) {
          camera.position.copy(stateObj.cameraGoal.pos);
          controls.target.copy(stateObj.cameraGoal.target);
          stateObj.cameraGoal = null;
        }
      }

      // Advance moving pieces
      for (let i = stateObj.activeMoves.length - 1; i >= 0; i--) {
        const anim = stateObj.activeMoves[i];
        anim.elapsed += dt;
        const rawT = Math.min(anim.elapsed / anim.duration, 1);
        // Smooth ease-in-out cubic
        const ease = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

        anim.rig.root.position.lerpVectors(anim.fromPos, anim.toPos, ease);
        if (anim.isKnight) {
          // Majestic leaping arc over other pieces
          anim.rig.root.position.y = Math.sin(rawT * Math.PI) * 1.45;
        } else if (anim.isPawn) {
          // Crisp marching steps along the trajectory
          anim.rig.root.position.y = Math.abs(Math.sin(rawT * Math.PI * 3)) * 0.24;
        } else {
          anim.rig.root.position.y = Math.sin(rawT * Math.PI) * 0.16;
        }

        // Also animate the piece's signature reaction while moving!
        applyPieceReactionPose(anim.rig, rawT);

        if (rawT >= 1) {
          anim.rig.root.position.copy(anim.toPos);
          applyPieceReactionPose(anim.rig, 1);
          stateObj.activeMoves.splice(i, 1);
        }
      }

      // Advance captured piece knock-away animations
      for (let i = stateObj.activeCaptures.length - 1; i >= 0; i--) {
        const cap = stateObj.activeCaptures[i];
        cap.elapsed += dt;
        const t = Math.min(cap.elapsed / cap.duration, 1);
        cap.rig.root.position.x += cap.knockDir.x * dt * 2.4;
        cap.rig.root.position.z += cap.knockDir.z * dt * 2.4;
        cap.rig.root.position.y = Math.sin(t * Math.PI) * 0.85;
        cap.rig.root.rotation.z = t * 1.65;
        const s = Math.max(0.001, 1 - t * t);
        cap.rig.root.scale.setScalar(s);

        if (t >= 1) {
          pieceGroup.remove(cap.rig.root);
          stateObj.activeCaptures.splice(i, 1);
        }
      }

      // Advance touch / showcase piece reactions
      for (const [sq, reaction] of stateObj.activeReactions.entries()) {
        const rig = stateObj.rigsBySquare.get(sq);
        if (!rig) {
          stateObj.activeReactions.delete(sq);
          continue;
        }
        // Skip if currently being driven by a move animation
        const isMoving = stateObj.activeMoves.some((m) => m.rig === rig);
        if (isMoving) {
          stateObj.activeReactions.delete(sq);
          continue;
        }
        reaction.elapsed += dt;
        const t = Math.min(reaction.elapsed / reaction.duration, 1);
        applyPieceReactionPose(rig, t);
        if (t >= 1) {
          stateObj.activeReactions.delete(sq);
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      envRT.dispose();
      stateObj.texturesToDispose.forEach((tex) => tex.dispose());
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
        }
      });
      Object.values(pieceMats).forEach((m) => m.dispose());
      lightSquareMat.dispose();
      darkSquareMat.dispose();
      frameMat.dispose();
      trimMat.dispose();
      floorMat.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // 2. Sync pieces & animate latest move smoothly
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;

    const move = ctx.pendingMove;
    ctx.pendingMove = null;

    // Build desired map
    const desired = new Map<Square, BoardPieceEntry>();
    for (const p of pieces) {
      desired.set(p.square, p);
    }

    // If a move was just executed, animate it from the existing rig cleanly!
    if (move) {
      const movingRig = ctx.rigsBySquare.get(move.from);
      // Handle captured piece knock-away
      const capturedSq: Square =
        move.flags.includes('e')
          ? (`${move.to[0]}${move.from[1]}` as Square)
          : move.to;
      const victimRig = ctx.rigsBySquare.get(capturedSq);

      if (victimRig && victimRig !== movingRig) {
        ctx.rigsBySquare.delete(capturedSq);
        const knockDir = new THREE.Vector3()
          .subVectors(squareToWorld(move.to, new THREE.Vector3()), squareToWorld(move.from, new THREE.Vector3()))
          .normalize();
        if (knockDir.lengthSq() < 0.01) knockDir.set(0.6, 0, 0.6);
        ctx.activeCaptures.push({
          rig: victimRig,
          elapsed: 0,
          duration: 0.42,
          knockDir,
        });
      }

      if (movingRig) {
        ctx.rigsBySquare.delete(move.from);
        const fromPos = movingRig.root.position.clone();
        const toPos = squareToWorld(move.to, new THREE.Vector3());

        // Handle promotion by replacing rig with promoted piece type
        let finalRig = movingRig;
        if (move.promotion) {
          ctx.pieceGroup.remove(movingRig.root);
          finalRig = createChessPiece(move.promotion, move.color, ctx.pieceMats);
          finalRig.root.position.copy(fromPos);
          ctx.pieceGroup.add(finalRig.root);
        }

        finalRig.root.userData.square = move.to;
        ctx.rigsBySquare.set(move.to, finalRig);
        ctx.activeMoves.push({
          rig: finalRig,
          fromPos,
          toPos,
          toSquare: move.to,
          elapsed: 0,
          duration: finalRig.pieceType === 'n' ? 0.78 : finalRig.pieceType === 'q' ? 0.92 : 0.72,
          isKnight: finalRig.pieceType === 'n',
          isPawn: finalRig.pieceType === 'p',
        });
      }

      // Handle castling rook slide
      if (move.flags.includes('k') || move.flags.includes('q')) {
        const rank = move.color === 'w' ? '1' : '8';
        const rookFrom = (move.flags.includes('k') ? `h${rank}` : `a${rank}`) as Square;
        const rookTo = (move.flags.includes('k') ? `f${rank}` : `d${rank}`) as Square;
        const rookRig = ctx.rigsBySquare.get(rookFrom);
        if (rookRig) {
          ctx.rigsBySquare.delete(rookFrom);
          const rFromPos = rookRig.root.position.clone();
          const rToPos = squareToWorld(rookTo, new THREE.Vector3());
          rookRig.root.userData.square = rookTo;
          ctx.rigsBySquare.set(rookTo, rookRig);
          ctx.activeMoves.push({
            rig: rookRig,
            fromPos: rFromPos,
            toPos: rToPos,
            toSquare: rookTo,
            elapsed: 0,
            duration: 0.75,
            isKnight: false,
            isPawn: false,
          });
        }
      }
    }

    // Reconcile any remaining differences (new game, undo, initial mount)
    for (const [sq, rig] of Array.from(ctx.rigsBySquare.entries())) {
      const target = desired.get(sq);
      if (!target || target.type !== rig.pieceType || target.color !== rig.color) {
        ctx.pieceGroup.remove(rig.root);
        ctx.rigsBySquare.delete(sq);
      }
    }

    for (const [sq, entry] of desired.entries()) {
      const existing = ctx.rigsBySquare.get(sq);
      if (!existing) {
        const rig = createChessPiece(entry.type, entry.color, ctx.pieceMats);
        squareToWorld(sq, _tmpVec);
        rig.root.position.copy(_tmpVec);
        rig.root.userData.square = sq;
        ctx.pieceGroup.add(rig.root);
        ctx.rigsBySquare.set(sq, rig);
      }
    }
  }, [pieces]);

  // 3. Update board theme textures cleanly
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;

    const maxAniso = Math.min(ctx.renderer.capabilities.getMaxAnisotropy(), 8);
    const next = createBoardTextures(boardTheme, maxAniso);

    ctx.lightSquareMat.map = next.lightMap;
    ctx.lightSquareMat.roughness = next.palette.roughLight;
    ctx.lightSquareMat.needsUpdate = true;

    ctx.darkSquareMat.map = next.darkMap;
    ctx.darkSquareMat.roughness = next.palette.roughDark;
    ctx.darkSquareMat.needsUpdate = true;

    ctx.frameMat.map = next.frameMap;
    ctx.frameMat.needsUpdate = true;

    ctx.trimMat.color.setHex(next.palette.trimHex);

    ctx.texturesToDispose.push(next.lightMap, next.darkMap, next.frameMap);
  }, [boardTheme]);

  // 4. Trigger smooth damped camera preset transition
  useEffect(() => {
    presetRef.current = cameraPreset;
    const ctx = sceneRefs.current;
    if (!ctx) return;
    const w = mountRef.current?.clientWidth || ctx.renderer.domElement.clientWidth || window.innerWidth;
    const h = mountRef.current?.clientHeight || ctx.renderer.domElement.clientHeight || window.innerHeight;
    const aspect = w / Math.max(h, 1);
    const framed = getPresetCameraPos(cameraPreset, aspect, w);
    applyBoardTopFraming(ctx.camera, framed.pos, framed.target, w, h);
    ctx.controls.maxDistance = framed.maxDistance;
    ctx.cameraGoal = { pos: framed.pos, target: framed.target };
  }, [cameraPreset, cameraPresetTrigger]);

  // 5. Render crisp board highlights (selection, legal moves, captures, last move, check)
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;

    // Clear previous markers
    while (ctx.highlightGroup.children.length > 0) {
      const child = ctx.highlightGroup.children[0] as THREE.Mesh;
      ctx.highlightGroup.remove(child);
      child.geometry?.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material?.dispose();
      }
    }

    const addSquareOverlay = (sq: Square, color: number, opacity: number, size = 0.94) => {
      const geo = new THREE.PlaneGeometry(size, size);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      squareToWorld(sq, mesh.position);
      mesh.position.y = 0.012;
      ctx.highlightGroup.add(mesh);
    };

    const addRingOverlay = (sq: Square, color: number, innerR: number, outerR: number, opacity = 0.9) => {
      const geo = new THREE.RingGeometry(innerR, outerR, 32);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      squareToWorld(sq, mesh.position);
      mesh.position.y = 0.018;
      ctx.highlightGroup.add(mesh);
    };

    if (lastMove) {
      addSquareOverlay(lastMove.from, 0xd4af6a, 0.22);
      addSquareOverlay(lastMove.to, 0xd4af6a, 0.3);
    }

    if (selectedSquare) {
      addSquareOverlay(selectedSquare, 0xe8c474, 0.34);
      addRingOverlay(selectedSquare, 0xf3d48a, 0.4, 0.46, 0.92);
    }

    const captureSet = new Set(captureTargets);
    for (const target of legalTargets) {
      if (captureSet.has(target)) {
        addRingOverlay(target, 0xe05252, 0.36, 0.46, 0.88);
      } else {
        const dotGeo = new THREE.CircleGeometry(0.15, 22);
        const dotMat = new THREE.MeshBasicMaterial({
          color: 0xe8c474,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.rotation.x = -Math.PI / 2;
        squareToWorld(target, dot.position);
        dot.position.y = 0.018;
        ctx.highlightGroup.add(dot);
      }
    }

    if (checkSquare) {
      addSquareOverlay(checkSquare, 0xdc2626, 0.42);
      addRingOverlay(checkSquare, 0xff4d4d, 0.39, 0.48, 0.95);
    }
  }, [selectedSquare, legalTargets, captureTargets, lastMove, checkSquare]);

  if (webglError) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-[#161d2b] text-[#f3efe6] p-6">
        <div className="max-w-md text-center space-y-3 border border-white/10 bg-[#141923] p-6 rounded-xl">
          <h2 className="font-display text-xl text-[#e2c282]">3Dchess</h2>
          <p className="text-sm text-[#b9c0ce]">
            WebGL is currently unavailable or was suspended by your browser. Please enable hardware acceleration or reload the page.
          </p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 w-full h-full touch-none" />;
});
