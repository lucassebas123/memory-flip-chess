// ==============================================================================
// STORE DE PREFERENCIAS DE USUARIO (AUDIO Y CONFIGURACIÓN DE MESA)
// ==============================================================================

import { browser } from '$app/environment';
import { writable } from 'svelte/store';
import type { BoardSize, BotDifficulty, GameMode } from '@memory-flip-chess/shared';

export interface UserSettings {
  /** Silencia los efectos de sonido de Howler.js (Etapa 4) */
  isMuted: boolean;
  /** Último tamaño de tablero seleccionado por el jugador */
  preferredBoardSize: BoardSize;
  /** Último modo de juego seleccionado */
  preferredMode: GameMode;
  /** Última dificultad de Bot elegida */
  preferredBotDifficulty: BotDifficulty;
}

const STORAGE_KEY = 'mfc_settings_v1';

const DEFAULT_SETTINGS: UserSettings = {
  isMuted: false,
  preferredBoardSize: 52,
  preferredMode: 'CLASSIC',
  preferredBotDifficulty: 'MEDIUM'
};

function loadInitialSettings(): UserSettings {
  if (!browser) return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<UserSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function createSettingsStore() {
  const { subscribe, update } = writable<UserSettings>(loadInitialSettings());

  function persist(next: UserSettings) {
    if (browser) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  }

  return {
    subscribe,
    toggleMute() {
      update((s) => {
        const next = { ...s, isMuted: !s.isMuted };
        persist(next);
        return next;
      });
    },
    setBoardSize(preferredBoardSize: BoardSize) {
      update((s) => {
        const next = { ...s, preferredBoardSize };
        persist(next);
        return next;
      });
    },
    setMode(preferredMode: GameMode) {
      update((s) => {
        const next = { ...s, preferredMode };
        persist(next);
        return next;
      });
    },
    setBotDifficulty(preferredBotDifficulty: BotDifficulty) {
      update((s) => {
        const next = { ...s, preferredBotDifficulty };
        persist(next);
        return next;
      });
    }
  };
}

export const settingsStore = createSettingsStore();
