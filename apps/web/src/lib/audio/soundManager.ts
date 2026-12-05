// ==============================================================================
// MOTOR DE AUDIO EN TIEMPO REAL CON HOWLER.JS + PITCH DINÁMICO + HÁPTICA
// Precarga un único Audio Sprite con latencia cero, aplica micro-variación
// tonal al voltear medallones y escala el pitch progresivamente con el combo.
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
      volume: 0.74
    });
  }

  /** Reproduce un efecto concreto del sprite con pitch opcional */
  public play(key: SoundEffectKey, rate?: number): void {
    if (!browser) return;
    if (!this.initialized) this.init();
    if (this.isMuted || !this.sprite) return;

    const soundId = this.sprite.play(key);
    if (typeof rate === 'number') {
      this.sprite.rate(rate, soundId);
    } else if (key === 'flip') {
      const organicRate = 0.96 + Math.random() * 0.08;
      this.sprite.rate(organicRate, soundId);
    }
  }

  /**
   * Reproduce el efecto de acierto adecuado según Reset y racha de combo,
   * elevando el pitch progresivamente al encadenar pares consecutivos.
   */
  public playMatchFeedback(
    resetCount: number,
    comboStreak: number,
    stolenFromOpponent: boolean
  ): void {
    const comboBoost = Math.min(0.32, Math.max(0, comboStreak - 1) * 0.065);
    const dynamicRate = 1 + comboBoost;

    if (stolenFromOpponent) {
      this.play('steal', Math.min(1.22, dynamicRate));
      this.vibrate([35, 30, 55]);
      return;
    }

    if (resetCount >= 10) {
      this.play('mythicMatch', Math.min(1.28, dynamicRate));
      this.vibrate([25, 20, 40]);
      return;
    }

    if (comboStreak >= 2) {
      this.play('combo', dynamicRate);
      this.vibrate([20, 20, 30]);
      return;
    }

    this.play('match', 1.0);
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
