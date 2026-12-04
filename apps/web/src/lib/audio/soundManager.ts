// ==============================================================================
// MOTOR DE AUDIO EN TIEMPO REAL CON HOWLER.JS + RETROALIMENTACIÓN HÁPTICA
// Precarga un único Audio Sprite para reproducir efectos con latencia cero,
// respeta el ajuste de silencio del usuario y dispara el sonido exclusivo Mítico
// cuando un jugador con Reset 10+ acierta un par.
// ==============================================================================

import { browser } from '$app/environment';
import { Howl, Howler } from 'howler';
import { settingsStore } from '$lib/stores/settingsStore';
import {
  SFX_SPRITE_MAP,
  SFX_SPRITE_URL,
  type SoundEffectKey
} from './spriteManifest';

class SoundManager {
  private sprite: Howl | null = null;
  private isMuted = false;
  private initialized = false;

  /** Inicializa y precarga el Audio Sprite en el navegador sincronizado con settingsStore */
  public init(): void {
    if (!browser || this.initialized) return;
    this.initialized = true;

    settingsStore.subscribe((settings) => {
      this.isMuted = settings.isMuted;
      Howler.mute(settings.isMuted);
    });

    this.sprite = new Howl({
      src: [SFX_SPRITE_URL],
      sprite: SFX_SPRITE_MAP,
      preload: true,
      volume: 0.72
    });
  }

  /** Reproduce un efecto concreto del sprite si el audio no está silenciado */
  public play(key: SoundEffectKey): void {
    if (!browser) return;
    if (!this.initialized) this.init();
    if (this.isMuted || !this.sprite) return;
    this.sprite.play(key);
  }

  /**
   * Reproduce el efecto de acierto adecuado según el nivel de Reset y racha:
   * - Reset >= 10 (Mítico): acorde prismático exclusivo.
   * - Combo >= 2: arpegio ascendente de racha.
   * - Normal: timbre limpio de acierto.
   */
  public playMatchFeedback(resetCount: number, comboStreak: number, stolenFromOpponent: boolean): void {
    if (stolenFromOpponent) {
      this.play('steal');
      this.vibrate([35, 30, 55]);
      return;
    }

    if (resetCount >= 10) {
      this.play('mythicMatch');
      this.vibrate([25, 20, 40]);
      return;
    }

    if (comboStreak >= 2) {
      this.play('combo');
      this.vibrate([20, 20, 30]);
      return;
    }

    this.play('match');
    this.vibrate(22);
  }

  /** Dispara una vibración breve en móviles compatibles (Android) para sensación táctil */
  public vibrate(pattern: number | number[]): void {
    if (!browser || this.isMuted) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignorar si el navegador restringe vibración sin gesto directo
      }
    }
  }
}

export const soundManager = new SoundManager();
