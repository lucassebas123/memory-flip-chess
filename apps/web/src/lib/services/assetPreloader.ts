// ==============================================================================
// PRECARGADOR DE ACTIVOS VECTORIALES Y AUDIO EN CACHÉ DEL NAVEGADOR
// Evita cualquier parpadeo al voltear una ficha por primera vez precargando
// las 27 ilustraciones SVG y el Audio Sprite en segundo plano al abrir la app.
// ==============================================================================

import { browser } from '$app/environment';
import { FRUITS_CLASSIC_DECK } from '@memory-flip-chess/shared';
import { soundManager } from '$lib/audio/soundManager';

let hasPreloaded = false;

/** Ejecuta la precarga única en segundo plano sin bloquear el renderizado inicial */
export function preloadGameAssets(): void {
  if (!browser || hasPreloaded) return;
  hasPreloaded = true;

  // 1. Inicializar y precargar Audio Sprite con Howler.js
  soundManager.init();

  // 2. Precargar los 27 vectores SVG en la caché de imágenes del navegador
  const runPreload = () => {
    for (const item of FRUITS_CLASSIC_DECK.items) {
      const img = new Image();
      img.decoding = 'async';
      img.src = item.svgAssetPath;
    }
  };

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(runPreload);
  } else {
    setTimeout(runPreload, 250);
  }
}
