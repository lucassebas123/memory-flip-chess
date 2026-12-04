// ==============================================================================
// MANIFIESTO DE TIEMPOS DEL AUDIO SPRITE (AUTOGENERADO)
// Cada entrada define [offsetMs, durationMs] dentro de /assets/audio/sfx-sprite.wav.
// ==============================================================================

export type SoundEffectKey =
  | 'suction'
  | 'flip'
  | 'match'
  | 'combo'
  | 'mythicMatch'
  | 'mismatch'
  | 'steal'
  | 'timeout'
  | 'victory'
  | 'resetAscend';

export const SFX_SPRITE_URL = '/assets/audio/sfx-sprite.wav';

export const SFX_SPRITE_MAP: Record<SoundEffectKey, [number, number]> = {
  "suction": [
    0,
    150
  ],
  "flip": [
    190,
    130
  ],
  "match": [
    360,
    360
  ],
  "combo": [
    760,
    440
  ],
  "mythicMatch": [
    1240,
    640
  ],
  "mismatch": [
    1920,
    300
  ],
  "steal": [
    2260,
    400
  ],
  "timeout": [
    2700,
    280
  ],
  "victory": [
    3020,
    860
  ],
  "resetAscend": [
    3920,
    1050
  ]
};
