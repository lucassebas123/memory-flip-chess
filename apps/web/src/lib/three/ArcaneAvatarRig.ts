// ==============================================================================
// GUARDIANES 3D ESTILIZADOS (Fantasía Arcana Low-Poly PBR — 0 KB de descarga)
// 4 arquetipos (Archimago, Paladín, Gólem, Centinela) con máquina de estados
// reactiva: IDLE, THINKING, CELEBRATE, FRUSTRATED, VICTORY y DEFEAT.
// ==============================================================================

import * as THREE from 'three';

export type AvatarArchetype = 'MAGE' | 'KNIGHT' | 'GOLEM' | 'SENTINEL';
export type AvatarMood = 'IDLE' | 'THINKING' | 'CELEBRATE' | 'FRUSTRATED' | 'VICTORY' | 'DEFEAT';

const ARCHETYPES: readonly AvatarArchetype[] = ['MAGE', 'KNIGHT', 'GOLEM', 'SENTINEL'];

export function pickArchetypeForPlayer(seed: string, resetCount: number, sideOffset: number): AvatarArchetype {
  let hash = resetCount * 31 + sideOffset * 17;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 33 + seed.charCodeAt(i)) >>> 0;
  }
  return ARCHETYPES[hash % ARCHETYPES.length] ?? 'MAGE';
}

export class ArcaneAvatarRig {
  public readonly root = new THREE.Group();
  public readonly bodyGroup = new THREE.Group();
  public readonly headGroup = new THREE.Group();
  public readonly haloRing: THREE.Mesh;
  public readonly anchorLight: THREE.PointLight;

  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly glowMat: THREE.MeshStandardMaterial;
  private readonly armorMat: THREE.MeshStandardMaterial;
  private readonly darkMat: THREE.MeshStandardMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];

  private readonly accentColor = new THREE.Color('#38bdf8');
  private readonly facingSign: number; // +1 para LEFT (mira a +X), -1 para RIGHT (mira a -X)

  private mood: AvatarMood = 'IDLE';
  private transientMood: 'CELEBRATE' | 'FRUSTRATED' | null = null;
  private transientTimer = 0;
  private flare = 0;
  private elapsed = 0;

  constructor(archetype: AvatarArchetype, colorHex: string, side: 'LEFT' | 'RIGHT') {
    this.facingSign = side === 'LEFT' ? 1 : -1;
    this.accentColor.set(colorHex || (side === 'LEFT' ? '#38bdf8' : '#f59e0b'));

    this.accentMat = new THREE.MeshStandardMaterial({
      color: this.accentColor,
      emissive: this.accentColor,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.45
    });

    this.glowMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: this.accentColor,
      emissiveIntensity: 2.0,
      roughness: 0.15,
      metalness: 0.1
    });

    this.armorMat = new THREE.MeshStandardMaterial({
      color: '#d8b467',
      roughness: 0.28,
      metalness: 0.82
    });

    this.darkMat = new THREE.MeshStandardMaterial({
      color: '#1b2236',
      roughness: 0.55,
      metalness: 0.25
    });

    // Pedestal rúnico flotante bajo el guardián
    const baseGeo = new THREE.CylinderGeometry(0.46, 0.54, 0.12, 8);
    const haloGeo = new THREE.TorusGeometry(0.56, 0.025, 8, 32);
    haloGeo.rotateX(Math.PI / 2);
    this.geometries.push(baseGeo, haloGeo);

    const baseMesh = new THREE.Mesh(baseGeo, this.darkMat);
    baseMesh.position.y = 0.06;
    baseMesh.receiveShadow = true;
    this.root.add(baseMesh);

    this.haloRing = new THREE.Mesh(haloGeo, this.glowMat);
    this.haloRing.position.y = 0.16;
    this.root.add(this.haloRing);

    // Luz local del guardián
    this.anchorLight = new THREE.PointLight(this.accentColor, 2.2, 9, 1.5);
    this.anchorLight.position.set(0, 1.35, 0.35);
    this.root.add(this.anchorLight);

    // Construir cuerpo estilizado según arquetipo
    this.bodyGroup.position.y = 0.22;
    this.headGroup.position.y = 0.68;
    this.bodyGroup.add(this.headGroup);
    this.root.add(this.bodyGroup);

    this.buildArchetypeMesh(archetype);

    // Orientar ligeramente hacia el centro del tablero y la cámara
    this.bodyGroup.rotation.y = this.facingSign * 0.65;
  }

  private buildArchetypeMesh(archetype: AvatarArchetype): void {
    // Torso / manto base
    const torsoGeo = new THREE.CylinderGeometry(0.2, 0.34, 0.56, 7);
    const headGeo = new THREE.DodecahedronGeometry(0.22, 0);
    const eyeGeo = new THREE.SphereGeometry(0.036, 8, 8);
    this.geometries.push(torsoGeo, headGeo, eyeGeo);

    const torso = new THREE.Mesh(torsoGeo, archetype === 'KNIGHT' ? this.armorMat : this.darkMat);
    torso.position.y = 0.32;
    torso.castShadow = true;
    this.bodyGroup.add(torso);

    // Núcleo energético en el pecho
    const coreGeo = new THREE.OctahedronGeometry(0.1, 0);
    this.geometries.push(coreGeo);
    const core = new THREE.Mesh(coreGeo, this.glowMat);
    core.position.set(0, 0.36, 0.22);
    this.bodyGroup.add(core);

    // Cabeza + ojos brillantes
    const head = new THREE.Mesh(headGeo, archetype === 'GOLEM' ? this.accentMat : this.darkMat);
    head.castShadow = true;
    this.headGroup.add(head);

    const leftEye = new THREE.Mesh(eyeGeo, this.glowMat);
    leftEye.position.set(-0.075, 0.02, 0.18);
    const rightEye = new THREE.Mesh(eyeGeo, this.glowMat);
    rightEye.position.set(0.075, 0.02, 0.18);
    this.headGroup.add(leftEye, rightEye);

    // Hombreras flotantes
    const pauldronGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.geometries.push(pauldronGeo);
    const leftPauldron = new THREE.Mesh(pauldronGeo, this.armorMat);
    leftPauldron.position.set(-0.34, 0.52, 0);
    const rightPauldron = new THREE.Mesh(pauldronGeo, this.armorMat);
    rightPauldron.position.set(0.34, 0.52, 0);
    this.bodyGroup.add(leftPauldron, rightPauldron);

    // Rasgo distintivo de cada arquetipo
    if (archetype === 'MAGE') {
      const brimGeo = new THREE.CylinderGeometry(0.34, 0.36, 0.04, 12);
      const coneGeo = new THREE.ConeGeometry(0.22, 0.48, 8);
      this.geometries.push(brimGeo, coneGeo);

      const brim = new THREE.Mesh(brimGeo, this.accentMat);
      brim.position.y = 0.18;
      const cone = new THREE.Mesh(coneGeo, this.accentMat);
      cone.position.set(0, 0.42, -0.03);
      cone.rotation.x = -0.18;
      this.headGroup.add(brim, cone);
    } else if (archetype === 'KNIGHT') {
      const crestGeo = new THREE.BoxGeometry(0.06, 0.28, 0.32);
      const visorGeo = new THREE.BoxGeometry(0.3, 0.07, 0.12);
      this.geometries.push(crestGeo, visorGeo);

      const crest = new THREE.Mesh(crestGeo, this.accentMat);
      crest.position.set(0, 0.24, -0.02);
      const visor = new THREE.Mesh(visorGeo, this.armorMat);
      visor.position.set(0, 0.03, 0.16);
      this.headGroup.add(crest, visor);
    } else if (archetype === 'GOLEM') {
      const shardGeo = new THREE.ConeGeometry(0.09, 0.34, 5);
      this.geometries.push(shardGeo);
      for (let i = -1; i <= 1; i++) {
        const shard = new THREE.Mesh(shardGeo, this.glowMat);
        shard.position.set(i * 0.14, 0.26 - Math.abs(i) * 0.05, -0.04);
        shard.rotation.z = -i * 0.28;
        this.headGroup.add(shard);
      }
    } else {
      // SENTINEL: corona astral + alas energéticas
      const crownGeo = new THREE.TorusGeometry(0.22, 0.03, 6, 16, Math.PI * 1.35);
      const wingGeo = new THREE.ConeGeometry(0.12, 0.56, 4);
      this.geometries.push(crownGeo, wingGeo);

      const crown = new THREE.Mesh(crownGeo, this.armorMat);
      crown.position.set(0, 0.24, 0);
      crown.rotation.z = -Math.PI * 0.175;
      this.headGroup.add(crown);

      const leftWing = new THREE.Mesh(wingGeo, this.accentMat);
      leftWing.position.set(-0.42, 0.48, -0.14);
      leftWing.rotation.z = 0.65;
      const rightWing = new THREE.Mesh(wingGeo, this.accentMat);
      rightWing.position.set(0.42, 0.48, -0.14);
      rightWing.rotation.z = -0.65;
      this.bodyGroup.add(leftWing, rightWing);
    }
  }

  public setColor(colorHex: string): void {
    this.accentColor.set(colorHex || '#38bdf8');
    this.accentMat.color.copy(this.accentColor);
    this.accentMat.emissive.copy(this.accentColor);
    this.glowMat.emissive.copy(this.accentColor);
    this.anchorLight.color.copy(this.accentColor);
  }

  public setBaseMood(mood: AvatarMood): void {
    this.mood = mood;
  }

  public triggerReaction(reaction: 'CELEBRATE' | 'FRUSTRATED', durationSec = 0.95): void {
    this.transientMood = reaction;
    this.transientTimer = durationSec;
    if (reaction === 'CELEBRATE') {
      this.flare = 1;
    }
  }

  public pulseAbsorb(): void {
    this.flare = 1;
  }

  public getEnergyTargetWorldPos(target: THREE.Vector3): THREE.Vector3 {
    target.set(this.root.position.x, this.root.position.y + 0.72, this.root.position.z);
    return target;
  }

  public update(dt: number, comboFactor: number): void {
    this.elapsed += dt;
    this.flare = Math.max(0, this.flare - dt * 2.3);

    if (this.transientTimer > 0) {
      this.transientTimer = Math.max(0, this.transientTimer - dt);
      if (this.transientTimer === 0) this.transientMood = null;
    }

    const activeMood: AvatarMood = this.transientMood ?? this.mood;
    const baseYaw = this.facingSign * 0.65;

    let targetY = 0.24 + Math.sin(this.elapsed * 2.4) * 0.06;
    let targetRotX = 0;
    let targetRotY = baseYaw;
    let targetScale = 1 + this.flare * 0.14;
    let lightTarget = 1.4;
    let haloSpeed = 0.8;

    if (activeMood === 'THINKING') {
      targetY = 0.3 + Math.sin(this.elapsed * 3.4) * 0.075;
      targetRotX = 0.1;
      lightTarget = 4.6 + comboFactor * 0.9;
      haloSpeed = 2.4 + comboFactor * 0.8;
    } else if (activeMood === 'CELEBRATE') {
      const p = Math.sin((1 - this.transientTimer / 0.95) * Math.PI);
      targetY = 0.28 + p * 0.46;
      targetRotY = baseYaw + (1 - this.transientTimer / 0.95) * Math.PI * 2 * this.facingSign;
      targetScale = 1.12 + p * 0.12;
      lightTarget = 6.8;
      haloSpeed = 5.5;
    } else if (activeMood === 'FRUSTRATED') {
      targetY = 0.18;
      targetRotX = 0.16;
      targetRotY = baseYaw + Math.sin(this.elapsed * 36) * 0.22;
      lightTarget = 1.0;
      haloSpeed = 0.4;
    } else if (activeMood === 'VICTORY') {
      targetY = 0.45 + Math.sin(this.elapsed * 4.2) * 0.12;
      targetRotY = baseYaw + Math.sin(this.elapsed * 2.0) * 0.35;
      targetScale = 1.15;
      lightTarget = 6.2;
      haloSpeed = 4.2;
    } else if (activeMood === 'DEFEAT') {
      targetY = 0.12;
      targetRotX = 0.32;
      targetScale = 0.88;
      lightTarget = 0.5;
      haloSpeed = 0.2;
    }

    this.bodyGroup.position.y = THREE.MathUtils.lerp(this.bodyGroup.position.y, targetY, dt * 9);
    this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, targetRotX, dt * 9);
    this.bodyGroup.rotation.y = THREE.MathUtils.lerp(this.bodyGroup.rotation.y, targetRotY, dt * 10);
    const nextScale = THREE.MathUtils.lerp(this.bodyGroup.scale.x, targetScale, dt * 10);
    this.bodyGroup.scale.setScalar(nextScale);

    this.haloRing.rotation.z += dt * haloSpeed;
    this.haloRing.scale.setScalar(1 + this.flare * 0.25);

    const targetIntensity = lightTarget + this.flare * 4.2;
    this.anchorLight.intensity += (targetIntensity - this.anchorLight.intensity) * dt * 8;
    this.glowMat.emissiveIntensity =
      activeMood === 'DEFEAT' ? 0.45 : 1.5 + this.flare * 1.4 + (activeMood === 'THINKING' ? 0.5 : 0);
  }

  public dispose(): void {
    for (const geo of this.geometries) geo.dispose();
    this.accentMat.dispose();
    this.glowMat.dispose();
    this.armorMat.dispose();
    this.darkMat.dispose();
  }
}
