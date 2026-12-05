// ==============================================================================
// TEXTURAS PROCEDURALES ARCANAS PARA TABLERO OCTOGONAL Y MEDALLONES CIRCULARES
// Genera la piedra rúnica, relieves, dorso zafiro/oro y anversos con SVG reales.
// ==============================================================================

import * as THREE from 'three';

export interface TableTextureSet {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/** Genera la superficie octogonal de piedra oscura con círculo rúnico y mapa de relieve */
export function createArcaneTableTextures(maxAnisotropy: number): TableTextureSet {
  const size = 1024;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  if (ctx !== null && bctx !== null) {
    // Base de piedra pizarra profunda con foco arcano central
    const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
    bgGrad.addColorStop(0, '#222b44');
    bgGrad.addColorStop(0.55, '#141a2b');
    bgGrad.addColorStop(1, '#090d17');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    // Textura mineral determinista
    for (let i = 0; i < 4800; i++) {
      const rx = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
      const ry = Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1);
      const px = rx * size;
      const py = ry * size;
      const r = 1 + (i % 3);
      const light = i % 2 === 0;
      ctx.fillStyle = light ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(px, py, r, r);
      bctx.fillStyle = light ? 'rgba(210,210,210,0.16)' : 'rgba(50,50,50,0.16)';
      bctx.fillRect(px, py, r, r);
    }

    // Anillos rúnicos concéntricos grabados en la piedra
    const rings = [190, 212, 370, 396, 468];
    for (const radius of rings) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = radius === 468 ? 'rgba(246, 201, 94, 0.34)' : 'rgba(218, 174, 88, 0.2)';
      ctx.lineWidth = radius === 212 || radius === 396 ? 3.5 : 1.8;
      ctx.stroke();

      bctx.beginPath();
      bctx.arc(cx, cy, radius, 0, Math.PI * 2);
      bctx.strokeStyle = '#303030';
      bctx.lineWidth = 5;
      bctx.stroke();
    }

    // Rayos octogonales tallados desde el núcleo
    ctx.save();
    ctx.translate(cx, cy);
    bctx.save();
    bctx.translate(cx, cy);
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4 + Math.PI / 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 212, Math.sin(angle) * 212);
      ctx.lineTo(Math.cos(angle) * 468, Math.sin(angle) * 468);
      ctx.strokeStyle = 'rgba(130, 198, 255, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      bctx.beginPath();
      bctx.moveTo(Math.cos(angle) * 212, Math.sin(angle) * 212);
      bctx.lineTo(Math.cos(angle) * 468, Math.sin(angle) * 468);
      bctx.strokeStyle = '#2c2c2c';
      bctx.lineWidth = 4;
      bctx.stroke();
    }
    ctx.restore();
    bctx.restore();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

/** Genera el dorso circular arcano de los medallones (zafiro, filigrana dorada y gema) */
export function createArcaneMedallionBackTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx !== null) {
    // Base azul zafiro radial
    const bg = ctx.createRadialGradient(c, c, 12, c, c, c);
    bg.addColorStop(0, '#2d4b88');
    bg.addColorStop(0.58, '#17254a');
    bg.addColorStop(1, '#0b1224');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Anillos dorados metálicos
    const gold = ctx.createLinearGradient(0, 0, size, size);
    gold.addColorStop(0, '#fbe49c');
    gold.addColorStop(0.5, '#c69034');
    gold.addColorStop(1, '#f8dc82');

    ctx.beginPath();
    ctx.arc(c, c, c - 10, 0, Math.PI * 2);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(c, c, c - 28, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(251, 228, 156, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Filigrana de estrella de 8 puntas
    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(0, -86);
      ctx.strokeStyle = 'rgba(248, 220, 130, 0.48)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -90, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fbe49c';
      ctx.fill();
    }
    ctx.restore();

    // Halo mágico + cristal central facetado
    const halo = ctx.createRadialGradient(c, c, 4, c, c, 46);
    halo.addColorStop(0, 'rgba(130, 236, 255, 0.95)');
    halo.addColorStop(0.45, 'rgba(56, 165, 255, 0.45)');
    halo.addColorStop(1, 'rgba(56, 165, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(c, c, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(c, c - 26);
    ctx.lineTo(c + 20, c);
    ctx.lineTo(c, c + 26);
    ctx.lineTo(c - 20, c);
    ctx.closePath();
    const gemGrad = ctx.createLinearGradient(c - 20, c - 26, c + 20, c + 26);
    gemGrad.addColorStop(0, '#e5fcff');
    gemGrad.addColorStop(0.45, '#38bdf8');
    gemGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = gemGrad;
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/** Genera el anverso circular del medallón y estampa el SVG real del mazo */
export function createArcaneMedallionFaceTexture(
  svgAssetPath: string | null,
  fallbackText: string,
  accentColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const c = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const drawBase = () => {
    if (ctx === null) return;

    // Fondo marfil / pergamino brillante con borde de acento
    const bg = ctx.createRadialGradient(c, c - 14, 14, c, c, c);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.66, '#f3ebd8');
    bg.addColorStop(1, '#d8c7a3');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Aura sutil del color de la pieza
    const aura = ctx.createRadialGradient(c, c, 10, c, c, 94);
    aura.addColorStop(0, `${accentColor}38`);
    aura.addColorStop(1, `${accentColor}00`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(c, c, 94, 0, Math.PI * 2);
    ctx.fill();

    // Anillo exterior coloreado + filete interior
    ctx.beginPath();
    ctx.arc(c, c, c - 10, 0, Math.PI * 2);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(c, c, c - 24, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(30, 24, 16, 0.16)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };

  drawBase();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  if (svgAssetPath !== null && svgAssetPath.length > 0 && ctx !== null) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      drawBase();
      const iconSize = size * 0.64;
      const offset = (size - iconSize) * 0.5;
      ctx.save();
      ctx.shadowColor = 'rgba(15, 18, 30, 0.28)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
      ctx.drawImage(img, offset, offset, iconSize, iconSize);
      ctx.restore();
      texture.needsUpdate = true;
    };
    img.src = svgAssetPath;
  } else if (ctx !== null) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 84px system-ui, sans-serif';
    ctx.fillStyle = '#1e293b';
    ctx.fillText(fallbackText.slice(0, 2).toUpperCase(), c, c);
  }

  return texture;
}
