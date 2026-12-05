// ==============================================================================
// MOTOR 3D ARCANO OCTOGONAL — FASE 2 (VFX ARCANOS + OBJECT POOLING A 60 FPS)
// Pedestal octogonal rúnico, medallones SVG, rayos de conexión entre pares,
// orbes de energía hacia los cristales de turno, ondas de choque y paralaje.
// ==============================================================================

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createArcaneMedallionBackTexture,
  createArcaneMedallionFaceTexture,
  createArcaneTableTextures
} from './arcaneTextures';

export type ArcaneTileStatus = 'HIDDEN' | 'REVEALED_TEMP' | 'CAPTURED';
export type TurnSide3D = 'LEFT' | 'RIGHT';

export interface ArcaneTileData {
  slotId: number;
  row: number;
  colInRow: number;
  rowCount: number;
  totalRows: number;
  status: ArcaneTileStatus;
  itemCode: string | null;
  svgAssetPath: string | null;
  accentColor: string;
  isShaking: boolean;
}

export interface ArcaneSyncPayload {
  tiles: ArcaneTileData[];
  activeSide: TurnSide3D;
  leftColorHex: string;
  rightColorHex: string;
  activeCombo: number;
  canInteract: boolean;
}

export interface ArcaneBoardCallbacks {
  onTileClick: (slotId: number) => void;
}

interface TileRig {
  slotId: number;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  frontMesh: THREE.Mesh;
  hoverRing: THREE.Mesh;
  baseX: number;
  baseZ: number;
  status: ArcaneTileStatus;
  faceCacheKey: string;
  flipProgress: number;
  flipVelocity: number;
  lift: number;
  liftVelocity: number;
  captureProgress: number;
  isShaking: boolean;
  shakePhase: number;
}

interface BurstParticle {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

interface ShockwaveRing {
  active: boolean;
  life: number;
  maxLife: number;
  maxScale: number;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface EnergyArc {
  active: boolean;
  life: number;
  maxLife: number;
  arcHeight: number;
  jitter: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  mainLine: THREE.Line;
  glowLine: THREE.Line;
  mainMat: THREE.LineBasicMaterial;
  glowMat: THREE.LineBasicMaterial;
}

interface SiphonOrb {
  active: boolean;
  life: number;
  maxLife: number;
  arcHeight: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  color: THREE.Color;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

const GOLD_COLOR = new THREE.Color('#f6c95e');
const WHITE_CORE = new THREE.Color('#ffffff');
const ARC_SEGMENTS = 18;

export class ArcaneBoardEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: ArcaneBoardCallbacks;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envRT: THREE.WebGLRenderTarget;

  private readonly boardGroup = new THREE.Group();
  private readonly tilesGroup = new THREE.Group();
  private readonly vfxGroup = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2(-9, -9);

  // Iluminación y cristales laterales ligados al prestigio de cada jugador
  private readonly rimGlowMaterial: THREE.MeshStandardMaterial;
  private readonly leftOrbMaterial: THREE.MeshStandardMaterial;
  private readonly rightOrbMaterial: THREE.MeshStandardMaterial;
  private readonly leftOrbMesh: THREE.Mesh;
  private readonly rightOrbMesh: THREE.Mesh;
  private readonly leftOrbLight: THREE.PointLight;
  private readonly rightOrbLight: THREE.PointLight;
  private readonly leftColor = new THREE.Color('#38bdf8');
  private readonly rightColor = new THREE.Color('#f59e0b');
  private readonly targetTurnColor = new THREE.Color('#38bdf8');
  private readonly currentTurnColor = new THREE.Color('#38bdf8');

  // Recursos compartidos de medallones
  private readonly maxAnisotropy: number;
  private readonly backTexture: THREE.CanvasTexture;
  private readonly tileRimMaterial: THREE.MeshStandardMaterial;
  private readonly tileBackMaterial: THREE.MeshStandardMaterial;
  private readonly socketMaterial: THREE.MeshStandardMaterial;
  private readonly faceMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
  private tileRigs: TileRig[] = [];
  private clickableMeshes: THREE.Object3D[] = [];
  private sharedTileGeos: THREE.BufferGeometry[] = [];
  private sharedVfxGeos: THREE.BufferGeometry[] = [];
  private layoutSignature = '';

  // Pedestal octogonal y huecos instanciados
  private tableTopMesh: THREE.Mesh | null = null;
  private tableFrameMesh: THREE.Mesh | null = null;
  private rimLightMesh: THREE.Mesh | null = null;
  private socketInstancedMesh: THREE.InstancedMesh | null = null;
  private boardRadius = 5.4;

  // Pools de VFX (0 asignaciones por frame)
  private readonly ambientPoints: THREE.Points;
  private readonly ambientCount = 95;
  private readonly burstPoints: THREE.Points;
  private readonly burstCount = 180;
  private readonly burstPool: BurstParticle[] = [];
  private readonly shockwavePool: ShockwaveRing[] = [];
  private readonly energyArcPool: EnergyArc[] = [];
  private readonly siphonOrbPool: SiphonOrb[] = [];
  private readonly tempVec = new THREE.Vector3();

  // Interacción, cámara, combos y DPR adaptativo
  private activeSide: TurnSide3D = 'LEFT';
  private activeCombo = 0;
  private canInteract = true;
  private hoveredSlotId: number | null = null;
  private pointerDownSlotId: number | null = null;
  private cameraBasePos = new THREE.Vector3(0, 10.5, 5.4);
  private parallaxTarget = new THREE.Vector2(0, 0);
  private parallaxCurrent = new THREE.Vector2(0, 0);
  private cameraShakeIntensity = 0;
  private leftOrbFlare = 0;
  private rightOrbFlare = 0;
  private rafId: number | null = null;
  private lastTimeMs = 0;
  private elapsedSeconds = 0;
  private currentDpr: number;
  private slowFrameAccumulator = 0;
  private isDisposed = false;

  private readonly resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: ArcaneBoardCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.currentDpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    this.scene = new THREE.Scene();

    // Reflejos metálicos PBR sin descargas externas
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.8;

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.2, 100);

    // Iluminación cálida principal + relleno arcano
    const hemiLight = new THREE.HemisphereLight('#d6e6ff', '#1b1428', 0.9);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2d9', 1.5);
    keyLight.position.set(4.2, 13.5, 6.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0008;
    this.scene.add(keyLight);

    // Materiales compartidos
    this.backTexture = createArcaneMedallionBackTexture(this.maxAnisotropy);
    this.tileRimMaterial = new THREE.MeshStandardMaterial({
      color: '#d4a145',
      metalness: 0.84,
      roughness: 0.22
    });
    this.tileBackMaterial = new THREE.MeshStandardMaterial({
      map: this.backTexture,
      roughness: 0.3,
      metalness: 0.24
    });
    this.socketMaterial = new THREE.MeshStandardMaterial({
      color: '#070b15',
      roughness: 0.9,
      metalness: 0.1
    });

    this.rimGlowMaterial = new THREE.MeshStandardMaterial({
      color: this.leftColor,
      emissive: this.leftColor,
      emissiveIntensity: 1.5,
      roughness: 0.22,
      metalness: 0.25
    });

    // Cristales flotantes laterales que indican turno, prestigio y absorben pares
    const orbGeo = new THREE.OctahedronGeometry(0.34, 0);
    this.sharedVfxGeos.push(orbGeo);
    this.leftOrbMaterial = new THREE.MeshStandardMaterial({
      color: this.leftColor,
      emissive: this.leftColor,
      emissiveIntensity: 1.85,
      roughness: 0.14,
      metalness: 0.12
    });
    this.rightOrbMaterial = new THREE.MeshStandardMaterial({
      color: this.rightColor,
      emissive: this.rightColor,
      emissiveIntensity: 1.85,
      roughness: 0.14,
      metalness: 0.12
    });
    this.leftOrbMesh = new THREE.Mesh(orbGeo, this.leftOrbMaterial);
    this.rightOrbMesh = new THREE.Mesh(orbGeo, this.rightOrbMaterial);
    this.leftOrbLight = new THREE.PointLight(this.leftColor, 4.8, 12, 1.5);
    this.rightOrbLight = new THREE.PointLight(this.rightColor, 1.1, 12, 1.5);

    this.boardGroup.add(this.leftOrbMesh, this.rightOrbMesh, this.leftOrbLight, this.rightOrbLight);
    this.scene.add(this.boardGroup);
    this.scene.add(this.tilesGroup);
    this.scene.add(this.vfxGroup);

    // Inicializar todos los pools de VFX
    this.ambientPoints = this.createAmbientDust();
    this.vfxGroup.add(this.ambientPoints);
    this.burstPoints = this.createBurstPool();
    this.vfxGroup.add(this.burstPoints);
    this.initShockwavePool();
    this.initEnergyArcPool();
    this.initSiphonOrbPool();

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointerleave', this.handlePointerLeave);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.handleResize();

    this.lastTimeMs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  /** Sincroniza el tablero octogonal, medallones y disparos de VFX desde Svelte */
  public syncState(payload: ArcaneSyncPayload): void {
    if (this.isDisposed) return;

    this.activeSide = payload.activeSide;
    this.activeCombo = Math.max(0, payload.activeCombo);
    this.canInteract = payload.canInteract;

    this.leftColor.set(payload.leftColorHex || '#38bdf8');
    this.rightColor.set(payload.rightColorHex || '#f59e0b');
    this.leftOrbMaterial.color.copy(this.leftColor);
    this.leftOrbMaterial.emissive.copy(this.leftColor);
    this.leftOrbLight.color.copy(this.leftColor);

    this.rightOrbMaterial.color.copy(this.rightColor);
    this.rightOrbMaterial.emissive.copy(this.rightColor);
    this.rightOrbLight.color.copy(this.rightColor);

    this.targetTurnColor.copy(payload.activeSide === 'LEFT' ? this.leftColor : this.rightColor);

    const sig = payload.tiles.map((t) => `${t.slotId}:${t.row}:${t.rowCount}`).join('|');
    const isFreshLayout = sig !== this.layoutSignature && payload.tiles.length > 0;
    if (isFreshLayout) {
      this.layoutSignature = sig;
      this.rebuildOctagonalLayout(payload.tiles);
    }

    const newlyCapturedRigs: TileRig[] = [];
    const turnTint = payload.activeSide === 'LEFT' ? this.leftColor : this.rightColor;

    for (let i = 0; i < payload.tiles.length; i++) {
      const data = payload.tiles[i];
      const rig = this.tileRigs[i];
      if (data === undefined || rig === undefined) continue;

      const prevStatus = rig.status;
      rig.status = data.status;
      rig.isShaking = data.isShaking;

      if (isFreshLayout) {
        rig.flipProgress = data.status === 'HIDDEN' ? 0 : 1;
        rig.captureProgress = data.status === 'CAPTURED' ? 1 : 0;
        rig.group.visible = data.status !== 'CAPTURED';
      } else {
        if (prevStatus === 'CAPTURED' && data.status === 'HIDDEN') {
          rig.captureProgress = 0;
          rig.flipProgress = 0;
          rig.flipVelocity = 0;
          rig.lift = 0.45;
          rig.liftVelocity = 0;
          rig.group.visible = true;
        } else if (prevStatus === 'HIDDEN' && data.status === 'REVEALED_TEMP') {
          rig.liftVelocity = 3.5;
          this.spawnShockwave(rig.baseX, 0.04, rig.baseZ, turnTint, 1.55, 0.34);
        } else if (prevStatus !== 'CAPTURED' && data.status === 'CAPTURED') {
          rig.liftVelocity = 2.9;
          newlyCapturedRigs.push(rig);
        }
      }

      if (data.itemCode !== null) {
        const key = `${data.itemCode}|${data.svgAssetPath ?? ''}|${data.accentColor}`;
        if (rig.faceCacheKey !== key) {
          rig.faceCacheKey = key;
          rig.frontMesh.material = this.getOrCreateFaceMaterial(
            key,
            data.svgAssetPath,
            data.itemCode,
            data.accentColor
          );
        }
      }
    }

    // Secuencia VFX de captura de par: rayos + ondas + orbes de sifón al cristal
    if (newlyCapturedRigs.length > 0) {
      const comboBoost = Math.min(4, Math.max(0, this.activeCombo - 1));
      const burstAmount = 26 + comboBoost * 8;
      this.cameraShakeIntensity = Math.min(0.24, this.cameraShakeIntensity + 0.09 + comboBoost * 0.03);

      const targetOrbPos =
        payload.activeSide === 'LEFT' ? this.leftOrbMesh.position : this.rightOrbMesh.position;

      for (const rig of newlyCapturedRigs) {
        const origin = new THREE.Vector3(rig.baseX, 0.36, rig.baseZ);
        this.spawnBurst(rig.baseX, 0.36, rig.baseZ, turnTint, burstAmount);
        this.spawnShockwave(
          rig.baseX,
          0.05,
          rig.baseZ,
          comboBoost > 0 ? GOLD_COLOR : turnTint,
          2.3 + comboBoost * 0.45,
          0.55
        );
        this.spawnSiphonOrb(origin, targetOrbPos, turnTint, 0.48);
      }

      // Rayo arcano que enlaza ambos medallones capturados
      const rigA = newlyCapturedRigs[0];
      const rigB = newlyCapturedRigs[1];
      if (rigA !== undefined && rigB !== undefined) {
        const pA = new THREE.Vector3(rigA.baseX, 0.42, rigA.baseZ);
        const pB = new THREE.Vector3(rigB.baseX, 0.42, rigB.baseZ);
        const arcColor = comboBoost >= 1 ? GOLD_COLOR : turnTint;
        this.spawnEnergyArc(pA, pB, arcColor, 0.95 + comboBoost * 0.18, 0.22, 0.56);

        // Rayo secundario desde el punto medio hacia el cristal del jugador
        const mid = pA.clone().lerp(pB, 0.5);
        mid.y += 0.65;
        this.spawnEnergyArc(mid, targetOrbPos, turnTint, 1.15, 0.18, 0.52);
      }
    }
  }

  /** Construye el pedestal octogonal, los huecos tallados instanciados y los medallones */
  private rebuildOctagonalLayout(tiles: ArcaneTileData[]): void {
    this.clearTileRigs();

    const maxCols = tiles.reduce((acc, t) => Math.max(acc, t.rowCount), 1);
    const totalRows = tiles[0]?.totalRows ?? 1;
    const pitch = 1.06;
    const tileRadius = 0.445;
    const tileHeight = 0.115;

    let maxDistFromCenter = 1;
    const positions: Array<{ x: number; z: number }> = [];

    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t === undefined) continue;
      const x = (t.colInRow - (t.rowCount - 1) * 0.5) * pitch;
      const z = (t.row - (totalRows - 1) * 0.5) * pitch;
      positions.push({ x, z });
      const dist = Math.hypot(x, z) + tileRadius;
      if (dist > maxDistFromCenter) maxDistFromCenter = dist;
    }

    const apothem = Math.max(
      maxDistFromCenter + 0.48,
      Math.max(maxCols, totalRows) * pitch * 0.5 + 0.42
    );
    this.boardRadius = apothem / Math.cos(Math.PI / 8);

    this.rebuildOctagonalPedestal(this.boardRadius);

    const socketGeo = new THREE.CylinderGeometry(tileRadius * 1.02, tileRadius * 0.96, 0.03, 24);
    this.socketInstancedMesh = new THREE.InstancedMesh(socketGeo, this.socketMaterial, tiles.length);
    this.socketInstancedMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < positions.length; i++) {
      const pos = positions[i];
      if (pos === undefined) continue;
      dummy.position.set(pos.x, 0.008, pos.z);
      dummy.updateMatrix();
      this.socketInstancedMesh.setMatrixAt(i, dummy.matrix);
    }
    this.socketInstancedMesh.instanceMatrix.needsUpdate = true;
    this.tilesGroup.add(this.socketInstancedMesh);

    const bodyGeo = new THREE.CylinderGeometry(tileRadius, tileRadius * 1.02, tileHeight, 28);
    const faceGeo = new THREE.CircleGeometry(tileRadius * 0.92, 28);
    const ringGeo = new THREE.RingGeometry(tileRadius * 1.04, tileRadius * 1.18, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.sharedTileGeos.push(bodyGeo, faceGeo, ringGeo, socketGeo);

    const defaultFaceMat = this.getOrCreateFaceMaterial('default', null, '?', '#c6933c');

    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const pos = positions[i];
      if (t === undefined || pos === undefined) continue;

      const group = new THREE.Group();
      group.position.set(pos.x, tileHeight * 0.5 + 0.015, pos.z);

      const bodyMesh = new THREE.Mesh(bodyGeo, this.tileRimMaterial);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      bodyMesh.userData['slotId'] = t.slotId;

      const backMesh = new THREE.Mesh(faceGeo, this.tileBackMaterial);
      backMesh.position.set(0, tileHeight * 0.5 + 0.002, 0);
      backMesh.rotation.set(-Math.PI / 2, 0, 0);

      const frontMesh = new THREE.Mesh(faceGeo, defaultFaceMat);
      frontMesh.position.set(0, -(tileHeight * 0.5 + 0.002), 0);
      frontMesh.rotation.set(Math.PI / 2, 0, Math.PI);

      const ringMat = new THREE.MeshBasicMaterial({
        color: GOLD_COLOR,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const hoverRing = new THREE.Mesh(ringGeo, ringMat);
      hoverRing.position.set(pos.x, 0.028, pos.z);
      this.tilesGroup.add(hoverRing);

      group.add(bodyMesh, backMesh, frontMesh);
      this.tilesGroup.add(group);
      this.clickableMeshes.push(bodyMesh);

      this.tileRigs.push({
        slotId: t.slotId,
        group,
        bodyMesh,
        frontMesh,
        hoverRing,
        baseX: pos.x,
        baseZ: pos.z,
        status: t.status,
        faceCacheKey: 'default',
        flipProgress: t.status === 'HIDDEN' ? 0 : 1,
        flipVelocity: 0,
        lift: 0,
        liftVelocity: 0,
        captureProgress: t.status === 'CAPTURED' ? 1 : 0,
        isShaking: false,
        shakePhase: 0
      });
    }

    this.fitCameraToBoard();
  }

  private rebuildOctagonalPedestal(radius: number): void {
    const disposeMesh = (mesh: THREE.Mesh | null) => {
      if (mesh === null) return;
      this.boardGroup.remove(mesh);
      mesh.geometry.dispose();
    };
    disposeMesh(this.tableTopMesh);
    disposeMesh(this.tableFrameMesh);
    disposeMesh(this.rimLightMesh);

    const { colorMap, bumpMap } = createArcaneTableTextures(this.maxAnisotropy);
    const octRotation = Math.PI / 8;

    const topGeo = new THREE.CylinderGeometry(radius, radius * 1.03, 0.34, 8);
    const topMat = new THREE.MeshStandardMaterial({
      map: colorMap,
      bumpMap,
      bumpScale: 0.04,
      roughness: 0.72,
      metalness: 0.18
    });
    this.tableTopMesh = new THREE.Mesh(topGeo, topMat);
    this.tableTopMesh.position.set(0, -0.17, 0);
    this.tableTopMesh.rotation.y = octRotation;
    this.tableTopMesh.receiveShadow = true;

    const frameGeo = new THREE.CylinderGeometry(radius + 0.36, radius + 0.52, 0.44, 8);
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#2a1d15',
      roughness: 0.52,
      metalness: 0.38
    });
    this.tableFrameMesh = new THREE.Mesh(frameGeo, frameMat);
    this.tableFrameMesh.position.set(0, -0.27, 0);
    this.tableFrameMesh.rotation.y = octRotation;
    this.tableFrameMesh.receiveShadow = true;

    const rimGeo = new THREE.CylinderGeometry(radius + 0.12, radius + 0.14, 0.08, 8);
    this.rimLightMesh = new THREE.Mesh(rimGeo, this.rimGlowMaterial);
    this.rimLightMesh.position.set(0, -0.025, 0);
    this.rimLightMesh.rotation.y = octRotation;

    this.boardGroup.add(this.tableTopMesh, this.tableFrameMesh, this.rimLightMesh);

    const orbX = radius * Math.cos(Math.PI / 8) + 0.52;
    this.leftOrbMesh.position.set(-orbX, 0.65, 0);
    this.rightOrbMesh.position.set(orbX, 0.65, 0);
    this.leftOrbLight.position.set(-orbX, 1.35, 0.5);
    this.rightOrbLight.position.set(orbX, 1.35, 0.5);
  }

  private getOrCreateFaceMaterial(
    key: string,
    svgAssetPath: string | null,
    fallbackText: string,
    accentColor: string
  ): THREE.MeshStandardMaterial {
    const cached = this.faceMaterialCache.get(key);
    if (cached !== undefined) return cached;

    const texture = createArcaneMedallionFaceTexture(
      svgAssetPath,
      fallbackText,
      accentColor,
      this.maxAnisotropy
    );
    const mat = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.36,
      metalness: 0.1
    });
    this.faceMaterialCache.set(key, mat);
    return mat;
  }

  private createAmbientDust(): THREE.Points {
    const positions = new Float32Array(this.ambientCount * 3);
    for (let i = 0; i < this.ambientCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 13;
      positions[i * 3 + 1] = 0.25 + Math.random() * 4.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 11;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#fae09e',
      size: 0.1,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    return new THREE.Points(geo, mat);
  }

  private createBurstPool(): THREE.Points {
    const positions = new Float32Array(this.burstCount * 3);
    for (let i = 0; i < this.burstCount; i++) {
      positions[i * 3 + 1] = -999;
      this.burstPool.push({ active: false, life: 0, maxLife: 0.7, vx: 0, vy: 0, vz: 0 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: GOLD_COLOR,
      size: 0.23,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    return new THREE.Points(geo, mat);
  }

  private initShockwavePool(): void {
    const geo = new THREE.RingGeometry(0.32, 0.46, 36);
    geo.rotateX(-Math.PI / 2);
    this.sharedVfxGeos.push(geo);

    for (let i = 0; i < 10; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: GOLD_COLOR,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, material);
      mesh.visible = false;
      this.vfxGroup.add(mesh);
      this.shockwavePool.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        maxScale: 2,
        mesh,
        material
      });
    }
  }

  private initEnergyArcPool(): void {
    for (let i = 0; i < 6; i++) {
      const mainGeo = new THREE.BufferGeometry();
      mainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_SEGMENTS * 3), 3));
      const glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_SEGMENTS * 3), 3));
      this.sharedVfxGeos.push(mainGeo, glowGeo);

      const mainMat = new THREE.LineBasicMaterial({
        color: WHITE_CORE,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const glowMat = new THREE.LineBasicMaterial({
        color: GOLD_COLOR,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const mainLine = new THREE.Line(mainGeo, mainMat);
      const glowLine = new THREE.Line(glowGeo, glowMat);
      mainLine.visible = false;
      glowLine.visible = false;
      this.vfxGroup.add(mainLine, glowLine);

      this.energyArcPool.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        arcHeight: 0.8,
        jitter: 0.18,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        mainLine,
        glowLine,
        mainMat,
        glowMat
      });
    }
  }

  private initSiphonOrbPool(): void {
    const orbGeo = new THREE.SphereGeometry(0.12, 10, 10);
    this.sharedVfxGeos.push(orbGeo);

    for (let i = 0; i < 6; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: GOLD_COLOR,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(orbGeo, material);
      mesh.visible = false;
      this.vfxGroup.add(mesh);

      this.siphonOrbPool.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        arcHeight: 1.5,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        color: new THREE.Color().copy(GOLD_COLOR),
        mesh,
        material
      });
    }
  }

  private spawnBurst(x: number, y: number, z: number, tint: THREE.Color, count = 28): void {
    const mat = this.burstPoints.material;
    if (mat instanceof THREE.PointsMaterial) {
      mat.color.copy(tint).lerp(GOLD_COLOR, 0.42);
    }
    const posAttr = this.burstPoints.geometry.getAttribute('position');
    if (posAttr instanceof THREE.BufferAttribute === false) return;

    let spawned = 0;
    for (let i = 0; i < this.burstPool.length && spawned < count; i++) {
      const p = this.burstPool[i];
      if (p === undefined || p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.52 + Math.random() * 0.36;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 2.7;
      p.vx = Math.cos(angle) * speed;
      p.vy = 2.1 + Math.random() * 2.9;
      p.vz = Math.sin(angle) * speed;
      posAttr.setXYZ(i, x, y, z);
      spawned += 1;
    }
    posAttr.needsUpdate = true;
  }

  private spawnShockwave(
    x: number,
    y: number,
    z: number,
    tint: THREE.Color,
    maxScale: number,
    duration: number
  ): void {
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const ring = this.shockwavePool[i];
      if (ring === undefined || ring.active) continue;
      ring.active = true;
      ring.life = 0;
      ring.maxLife = duration;
      ring.maxScale = maxScale;
      ring.material.color.copy(tint);
      ring.material.opacity = 0.9;
      ring.mesh.position.set(x, y, z);
      ring.mesh.scale.setScalar(0.35);
      ring.mesh.visible = true;
      return;
    }
  }

  private spawnEnergyArc(
    start: THREE.Vector3,
    end: THREE.Vector3,
    tint: THREE.Color,
    arcHeight: number,
    jitter: number,
    duration: number
  ): void {
    for (let i = 0; i < this.energyArcPool.length; i++) {
      const arc = this.energyArcPool[i];
      if (arc === undefined || arc.active) continue;
      arc.active = true;
      arc.life = 0;
      arc.maxLife = duration;
      arc.arcHeight = arcHeight;
      arc.jitter = jitter;
      arc.start.copy(start);
      arc.end.copy(end);
      arc.mainMat.color.copy(WHITE_CORE).lerp(tint, 0.35);
      arc.glowMat.color.copy(tint);
      arc.mainMat.opacity = 1;
      arc.glowMat.opacity = 0.95;
      arc.mainLine.visible = true;
      arc.glowLine.visible = true;
      return;
    }
  }

  private spawnSiphonOrb(
    start: THREE.Vector3,
    end: THREE.Vector3,
    tint: THREE.Color,
    duration: number
  ): void {
    for (let i = 0; i < this.siphonOrbPool.length; i++) {
      const orb = this.siphonOrbPool[i];
      if (orb === undefined || orb.active) continue;
      orb.active = true;
      orb.life = 0;
      orb.maxLife = duration;
      orb.arcHeight = 1.45 + Math.random() * 0.45;
      orb.start.copy(start);
      orb.end.copy(end);
      orb.color.copy(tint);
      orb.material.color.copy(tint).lerp(WHITE_CORE, 0.4);
      orb.material.opacity = 0.95;
      orb.mesh.position.copy(start);
      orb.mesh.scale.setScalar(1);
      orb.mesh.visible = true;
      return;
    }
  }

  private fitCameraToBoard(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const spanZ = this.boardRadius * 2.08;
    const spanX = this.boardRadius * 2.28;
    const distZ = spanZ / (2 * Math.tan(fovRad * 0.5));
    const distX = spanX / (2 * Math.tan(fovRad * 0.5) * Math.max(0.55, aspect));
    const dist = Math.max(distZ, distX, 7.2);

    const tilt = THREE.MathUtils.degToRad(64);
    this.cameraBasePos.set(0, Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    this.camera.position.copy(this.cameraBasePos);
    this.camera.lookAt(0, -0.1, 0.08);
  }

  private handleResize(): void {
    if (this.isDisposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.fitCameraToBoard();
  }

  private updatePointerNdc(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    // Paralaje sutil estilo 2026 solo en puntero con mouse
    if (event.pointerType === 'mouse') {
      this.parallaxTarget.set(this.pointerNdc.x * 0.24, this.pointerNdc.y * 0.14);
    }
  }

  private pickSlotUnderPointer(): number | null {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      if (hit === undefined || hit.object.parent?.visible === false) continue;
      const slotId = hit.object.userData['slotId'];
      if (typeof slotId === 'number') return slotId;
    }
    return null;
  }

  private readonly handlePointerMove = (event: PointerEvent): void => {
    this.updatePointerNdc(event);
    const slot = this.pickSlotUnderPointer();
    this.hoveredSlotId = slot;

    const rig = slot !== null ? this.tileRigs.find((r) => r.slotId === slot) : undefined;
    const clickable = this.canInteract && rig !== undefined && rig.status === 'HIDDEN';
    this.renderer.domElement.style.cursor = clickable ? 'pointer' : 'default';
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    this.updatePointerNdc(event);
    this.pointerDownSlotId = this.pickSlotUnderPointer();
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    this.updatePointerNdc(event);
    const releasedSlot = this.pickSlotUnderPointer();
    if (this.canInteract && releasedSlot !== null && releasedSlot === this.pointerDownSlotId) {
      const rig = this.tileRigs.find((r) => r.slotId === releasedSlot);
      if (rig !== undefined && rig.status === 'HIDDEN') {
        this.callbacks.onTileClick(releasedSlot);
      }
    }
    this.pointerDownSlotId = null;
  };

  private readonly handlePointerLeave = (): void => {
    this.hoveredSlotId = null;
    this.pointerDownSlotId = null;
    this.parallaxTarget.set(0, 0);
    this.renderer.domElement.style.cursor = 'default';
  };

  private readonly tick = (nowMs: number): void => {
    if (this.isDisposed) return;
    this.rafId = requestAnimationFrame(this.tick);

    const rawDt = (nowMs - this.lastTimeMs) / 1000;
    this.lastTimeMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedSeconds += dt;

    // Adaptive DPR para mantener 60 FPS en cualquier pantalla
    if (rawDt > 0.021 && this.currentDpr > 1.0) {
      this.slowFrameAccumulator += rawDt;
      if (this.slowFrameAccumulator > 1.2) {
        this.currentDpr = Math.max(1.0, this.currentDpr - 0.25);
        this.renderer.setPixelRatio(this.currentDpr);
        this.slowFrameAccumulator = 0;
      }
    } else {
      this.slowFrameAccumulator = Math.max(0, this.slowFrameAccumulator - rawDt * 0.5);
    }

    const comboFactor = Math.min(4, Math.max(0, this.activeCombo - 1));

    // Aura de turno + sobrecarga de combo
    this.currentTurnColor.lerp(this.targetTurnColor, Math.min(1, dt * 6));
    this.rimGlowMaterial.color.copy(this.currentTurnColor);
    this.rimGlowMaterial.emissive.copy(this.currentTurnColor);
    this.rimGlowMaterial.emissiveIntensity =
      1.28 + comboFactor * 0.35 + Math.sin(this.elapsedSeconds * (3.4 + comboFactor * 1.4)) * 0.32;

    // Cristales laterales con pulso de absorción de energía
    this.leftOrbFlare = Math.max(0, this.leftOrbFlare - dt * 2.4);
    this.rightOrbFlare = Math.max(0, this.rightOrbFlare - dt * 2.4);

    const bob = Math.sin(this.elapsedSeconds * 2.5) * 0.12;
    this.leftOrbMesh.position.y = 0.65 + bob + this.leftOrbFlare * 0.18;
    this.rightOrbMesh.position.y = 0.65 - bob + this.rightOrbFlare * 0.18;
    this.leftOrbMesh.scale.setScalar(1 + this.leftOrbFlare * 0.38);
    this.rightOrbMesh.scale.setScalar(1 + this.rightOrbFlare * 0.38);
    this.leftOrbMesh.rotation.y +=
      dt * (this.activeSide === 'LEFT' ? 2.1 + comboFactor * 0.85 : 0.45);
    this.rightOrbMesh.rotation.y -=
      dt * (this.activeSide === 'RIGHT' ? 2.1 + comboFactor * 0.85 : 0.45);

    const leftIntensity =
      (this.activeSide === 'LEFT' ? 5.2 + comboFactor * 1.1 : 0.9) + this.leftOrbFlare * 5.0;
    const rightIntensity =
      (this.activeSide === 'RIGHT' ? 5.2 + comboFactor * 1.1 : 0.9) + this.rightOrbFlare * 5.0;
    this.leftOrbLight.intensity += (leftIntensity - this.leftOrbLight.intensity) * dt * 8;
    this.rightOrbLight.intensity += (rightIntensity - this.rightOrbLight.intensity) * dt * 8;

    // Físicas de resorte de los medallones
    for (let i = 0; i < this.tileRigs.length; i++) {
      const rig = this.tileRigs[i];
      if (rig === undefined) continue;

      if (rig.status === 'CAPTURED') {
        if (rig.captureProgress < 1) {
          rig.captureProgress = Math.min(1, rig.captureProgress + dt * 2.2);
          const ease = 1 - Math.pow(1 - rig.captureProgress, 3);
          rig.group.position.set(rig.baseX, 0.08 + ease * 1.2, rig.baseZ);
          rig.group.rotation.y += dt * 7.5;
          rig.group.rotation.z = Math.PI;
          rig.group.scale.setScalar(Math.max(0.001, 1 - ease));
          if (rig.captureProgress >= 1) rig.group.visible = false;
        }
        const ringMat = rig.hoverRing.material;
        if (ringMat instanceof THREE.MeshBasicMaterial) ringMat.opacity = 0;
        continue;
      }

      rig.group.visible = true;
      rig.group.rotation.y = 0;

      const targetFlip = rig.status === 'HIDDEN' ? 0 : 1;
      const flipForce = (targetFlip - rig.flipProgress) * 155;
      rig.flipVelocity = (rig.flipVelocity + flipForce * dt) * Math.exp(-13.5 * dt);
      rig.flipProgress = THREE.MathUtils.clamp(rig.flipProgress + rig.flipVelocity * dt, 0, 1);

      const isHovered =
        this.canInteract && this.hoveredSlotId === rig.slotId && rig.status === 'HIDDEN';
      const targetLift = isHovered ? 0.17 : 0;
      const liftForce = (targetLift - rig.lift) * 185;
      rig.liftVelocity = (rig.liftVelocity + liftForce * dt) * Math.exp(-14 * dt);
      rig.lift += rig.liftVelocity * dt;

      const flipArc = Math.sin(rig.flipProgress * Math.PI) * 0.65;

      let shakeX = 0;
      if (rig.isShaking) {
        rig.shakePhase += dt * 52;
        shakeX = Math.sin(rig.shakePhase) * 0.065;
      } else {
        rig.shakePhase = 0;
      }

      rig.group.position.set(rig.baseX + shakeX, 0.075 + rig.lift + flipArc, rig.baseZ);
      rig.group.rotation.z = rig.flipProgress * Math.PI;
      rig.group.rotation.x = THREE.MathUtils.lerp(
        rig.group.rotation.x,
        isHovered ? -0.15 : 0,
        dt * 12
      );
      rig.group.scale.setScalar(1);

      const ringMat = rig.hoverRing.material;
      if (ringMat instanceof THREE.MeshBasicMaterial) {
        const targetOp = isHovered ? 0.9 : 0;
        ringMat.opacity += (targetOp - ringMat.opacity) * dt * 14;
      }
    }

    // Polvo arcano ascendente (se acelera en rachas de combo)
    const ambAttr = this.ambientPoints.geometry.getAttribute('position');
    if (ambAttr instanceof THREE.BufferAttribute) {
      const riseSpeed = 0.16 + comboFactor * 0.12;
      for (let i = 0; i < this.ambientCount; i++) {
        let y = ambAttr.getY(i) + dt * riseSpeed;
        if (y > 4.6) y = 0.25;
        const x = ambAttr.getX(i) + Math.sin(this.elapsedSeconds + i) * dt * 0.06;
        ambAttr.setXY(i, x, y);
      }
      ambAttr.needsUpdate = true;
    }

    // Chispas de captura
    const burstAttr = this.burstPoints.geometry.getAttribute('position');
    if (burstAttr instanceof THREE.BufferAttribute) {
      let dirty = false;
      for (let i = 0; i < this.burstPool.length; i++) {
        const p = this.burstPool[i];
        if (p === undefined || p.active === false) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          burstAttr.setXYZ(i, 0, -999, 0);
        } else {
          p.vy -= 6.5 * dt;
          burstAttr.setXYZ(
            i,
            burstAttr.getX(i) + p.vx * dt,
            burstAttr.getY(i) + p.vy * dt,
            burstAttr.getZ(i) + p.vz * dt
          );
        }
        dirty = true;
      }
      if (dirty) burstAttr.needsUpdate = true;
    }

    // Ondas de choque expansivas
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const ring = this.shockwavePool[i];
      if (ring === undefined || ring.active === false) continue;
      ring.life += dt;
      if (ring.life >= ring.maxLife) {
        ring.active = false;
        ring.mesh.visible = false;
      } else {
        const t = ring.life / ring.maxLife;
        const easeOut = 1 - Math.pow(1 - t, 3);
        ring.mesh.scale.setScalar(0.35 + easeOut * (ring.maxScale - 0.35));
        ring.material.opacity = (1 - t) * 0.88;
      }
    }

    // Rayos arcanos conectando medallones y cristales
    for (let i = 0; i < this.energyArcPool.length; i++) {
      const arc = this.energyArcPool[i];
      if (arc === undefined || arc.active === false) continue;
      arc.life += dt;
      if (arc.life >= arc.maxLife) {
        arc.active = false;
        arc.mainLine.visible = false;
        arc.glowLine.visible = false;
      } else {
        const t = arc.life / arc.maxLife;
        const fade = Math.sin((1 - t) * Math.PI * 0.5);
        arc.mainMat.opacity = fade;
        arc.glowMat.opacity = fade * 0.85;

        const mainAttr = arc.mainLine.geometry.getAttribute('position');
        const glowAttr = arc.glowLine.geometry.getAttribute('position');
        if (mainAttr instanceof THREE.BufferAttribute && glowAttr instanceof THREE.BufferAttribute) {
          for (let s = 0; s < ARC_SEGMENTS; s++) {
            const u = s / (ARC_SEGMENTS - 1);
            const env = Math.sin(u * Math.PI);
            this.tempVec.lerpVectors(arc.start, arc.end, u);
            const baseY = this.tempVec.y + env * arc.arcHeight;
            const jx = (Math.random() - 0.5) * arc.jitter * env;
            const jy = (Math.random() - 0.5) * arc.jitter * env;
            const jz = (Math.random() - 0.5) * arc.jitter * env;
            mainAttr.setXYZ(s, this.tempVec.x + jx, baseY + jy, this.tempVec.z + jz);
            glowAttr.setXYZ(
              s,
              this.tempVec.x - jx * 1.35,
              baseY + jy * 1.25 + 0.04,
              this.tempVec.z - jz * 1.35
            );
          }
          mainAttr.needsUpdate = true;
          glowAttr.needsUpdate = true;
        }
      }
    }

    // Orbes de sifón volando al cristal del jugador activo
    for (let i = 0; i < this.siphonOrbPool.length; i++) {
      const orb = this.siphonOrbPool[i];
      if (orb === undefined || orb.active === false) continue;
      orb.life += dt;
      if (orb.life >= orb.maxLife) {
        orb.active = false;
        orb.mesh.visible = false;
        if (orb.end.x < 0) {
          this.leftOrbFlare = 1;
        } else {
          this.rightOrbFlare = 1;
        }
        this.spawnBurst(orb.end.x, orb.end.y, orb.end.z, orb.color, 14);
      } else {
        const t = orb.life / orb.maxLife;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        this.tempVec.lerpVectors(orb.start, orb.end, ease);
        this.tempVec.y += Math.sin(ease * Math.PI) * orb.arcHeight;
        orb.mesh.position.copy(this.tempVec);
        orb.mesh.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.55);
      }
    }

    // Cámara: paralaje táctil + micro camera shake
    this.parallaxCurrent.lerp(this.parallaxTarget, Math.min(1, dt * 6));
    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShakeIntensity > 0.001) {
      this.cameraShakeIntensity *= Math.exp(-12 * dt);
      shakeX = (Math.random() - 0.5) * this.cameraShakeIntensity;
      shakeY = (Math.random() - 0.5) * this.cameraShakeIntensity;
    }

    this.camera.position.set(
      this.cameraBasePos.x + this.parallaxCurrent.x + shakeX,
      this.cameraBasePos.y + shakeY,
      this.cameraBasePos.z - this.parallaxCurrent.y
    );
    this.camera.lookAt(0, -0.1, 0.08);

    this.renderer.render(this.scene, this.camera);
  };

  private clearTileRigs(): void {
    for (const rig of this.tileRigs) {
      const mat = rig.hoverRing.material;
      if (mat instanceof THREE.Material) mat.dispose();
    }
    while (this.tilesGroup.children.length > 0) {
      const child = this.tilesGroup.children[0];
      if (child !== undefined) this.tilesGroup.remove(child);
    }
    for (const geo of this.sharedTileGeos) geo.dispose();
    this.sharedTileGeos = [];
    this.socketInstancedMesh = null;
    this.tileRigs = [];
    this.clickableMeshes = [];
  }

  public dispose(): void {
    this.isDisposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);

    this.clearTileRigs();
    for (const geo of this.sharedVfxGeos) geo.dispose();
    this.sharedVfxGeos = [];

    for (const ring of this.shockwavePool) ring.material.dispose();
    for (const arc of this.energyArcPool) {
      arc.mainMat.dispose();
      arc.glowMat.dispose();
    }
    for (const orb of this.siphonOrbPool) orb.material.dispose();

    this.backTexture.dispose();
    this.tileRimMaterial.dispose();
    this.tileBackMaterial.dispose();
    this.socketMaterial.dispose();
    this.rimGlowMaterial.dispose();
    this.leftOrbMaterial.dispose();
    this.rightOrbMaterial.dispose();

    for (const mat of this.faceMaterialCache.values()) {
      mat.map?.dispose();
      mat.dispose();
    }
    this.faceMaterialCache.clear();

    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
