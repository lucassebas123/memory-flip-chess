// ==============================================================================
// CALCULADORA DE PROGRESIÓN: XP, NIVELES (1..100), RESETS Y PUNTOS DE RANKING
// Replica con exactitud matemática las fórmulas implementadas en PostgreSQL para
// garantizar coherencia total entre la UI, los previsualizadores y el servidor.
// ==============================================================================

import {
  LEVEL_TIERS,
  MATCH_REWARD_CONSTANTS,
  MAX_PLAYER_LEVEL,
  MIN_PLAYER_LEVEL,
  RESET_TIERS,
  XP_CURVE_BASE,
  XP_CURVE_STEP
} from '../constants/progression';
import type {
  LevelProgressResult,
  MatchRewardBreakdown,
  MatchRewardInput,
  PlayerPresentation
} from '../types/progression';

/**
 * Calcula la cantidad de XP necesaria para pasar del nivel recibido al siguiente.
 * Fórmula: 100 + (nivel - 1) * 15.
 */
export function getXpRequiredForNextLevel(level: number): number {
  const clamped = Math.min(MAX_PLAYER_LEVEL, Math.max(MIN_PLAYER_LEVEL, Math.floor(level)));
  return XP_CURVE_BASE + (clamped - 1) * XP_CURVE_STEP;
}

/**
 * Calcula la XP acumulada total necesaria para completar un ciclo entero (Nivel 1 -> 100).
 * Resultado exacto: 82.665 XP.
 */
export function getTotalXpForFullResetCycle(): number {
  let total = 0;
  for (let level = MIN_PLAYER_LEVEL; level < MAX_PLAYER_LEVEL; level += 1) {
    total += getXpRequiredForNextLevel(level);
  }
  return total;
}

/**
 * Calcula la XP y los Puntos de Ranking (RP) obtenidos al concluir una partida.
 * Regla de balance: el bono x2.0/x1.5 multiplica ÚNICAMENTE la XP, jamás los RP.
 */
export function calculateMatchRewards(input: MatchRewardInput): MatchRewardBreakdown {
  let baseXp = 0;

  if (input.outcome === 'WIN') {
    baseXp += MATCH_REWARD_CONSTANTS.XP_WIN;
  } else if (input.outcome === 'DRAW') {
    baseXp += MATCH_REWARD_CONSTANTS.XP_DRAW;
  } else {
    baseXp += MATCH_REWARD_CONSTANTS.XP_LOSS;
  }

  baseXp += Math.max(0, input.pairsCaptured) * MATCH_REWARD_CONSTANTS.XP_PER_CAPTURED_PAIR;

  if (input.maxComboStreak >= MATCH_REWARD_CONSTANTS.XP_COMBO_BONUS_THRESHOLD) {
    baseXp += MATCH_REWARD_CONSTANTS.XP_COMBO_BONUS;
  }

  // Las partidas contra Bot otorgan 50% de XP y nunca suman Puntos de Ranking (RP)
  if (!input.isOnlineMatch) {
    baseXp = Math.round(baseXp * MATCH_REWARD_CONSTANTS.BOT_XP_MULTIPLIER);
  }

  const appliedXpMultiplier =
    input.isXpBoostActive && input.activeXpBoostMultiplier > 1
      ? input.activeXpBoostMultiplier
      : 1.0;

  const finalXp = Math.round(baseXp * appliedXpMultiplier);

  let rankingPoints = 0;
  if (input.isOnlineMatch) {
    if (input.outcome === 'WIN') {
      rankingPoints = MATCH_REWARD_CONSTANTS.RP_WIN;
      if (input.consecutiveWinsAfterMatch >= 2) {
        rankingPoints += MATCH_REWARD_CONSTANTS.RP_WIN_STREAK_BONUS;
      }
    } else if (input.outcome === 'DRAW') {
      rankingPoints = MATCH_REWARD_CONSTANTS.RP_DRAW;
    } else {
      rankingPoints = MATCH_REWARD_CONSTANTS.RP_LOSS;
    }
  }

  return {
    baseXp,
    appliedXpMultiplier,
    finalXp,
    rankingPoints
  };
}

/**
 * Aplica XP ganada sobre el nivel actual respetando el tope estricto en Nivel 100.
 * El excedente al llegar al Nivel 100 se topa hasta que el jugador realice su Reset.
 */
export function applyXpToLevel(
  currentLevel: number,
  currentXp: number,
  xpGained: number
): LevelProgressResult {
  let level = Math.min(MAX_PLAYER_LEVEL, Math.max(MIN_PLAYER_LEVEL, Math.floor(currentLevel)));
  let xp = Math.max(0, Math.floor(currentXp)) + Math.max(0, Math.floor(xpGained));
  const initialLevel = level;

  while (level < MAX_PLAYER_LEVEL) {
    const needed = getXpRequiredForNextLevel(level);
    if (xp < needed) break;
    xp -= needed;
    level += 1;
  }

  // En el nivel máximo (100), la barra queda llena hasta que el jugador ejecute el Reset
  if (level === MAX_PLAYER_LEVEL) {
    xp = Math.min(xp, getXpRequiredForNextLevel(MAX_PLAYER_LEVEL));
  }

  return {
    newLevel: level,
    newCurrentXp: xp,
    xpRequiredForNextLevel: getXpRequiredForNextLevel(level),
    levelsGained: level - initialLevel,
    canTriggerReset: level === MAX_PLAYER_LEVEL
  };
}

/**
 * Simula la transición de estado al pulsar "ASCENDER (RESET)" en Nivel 100.
 * Reinicia a Nivel 1 con 0 XP e incrementa el contador de Reset en +1.
 */
export function executePrestigeReset(currentLevel: number, currentResetCount: number) {
  if (currentLevel < MAX_PLAYER_LEVEL) {
    throw new Error('Player must reach level 100 before triggering a reset');
  }
  return {
    newLevel: MIN_PLAYER_LEVEL,
    newCurrentXp: 0,
    newResetCount: Math.max(0, Math.floor(currentResetCount)) + 1
  };
}

/**
 * Resuelve toda la información visual y de rangos de un jugador para renderizar
 * su placa en salas, rankings y en el previsualizador interactivo de /ranks.
 */
export function resolvePlayerPresentation(
  username: string,
  resetCount: number,
  level: number
): PlayerPresentation {
  const safeReset = Math.max(0, Math.floor(resetCount));
  const safeLevel = Math.min(MAX_PLAYER_LEVEL, Math.max(MIN_PLAYER_LEVEL, Math.floor(level)));

  const resetTierIndex = Math.min(safeReset, RESET_TIERS.length - 1);
  const resetTier = RESET_TIERS[resetTierIndex] ?? RESET_TIERS[0];
  if (!resetTier) {
    throw new Error('RESET_TIERS configuration is empty');
  }

  const levelTier =
    LEVEL_TIERS.find((tier) => safeLevel >= tier.minLevel && safeLevel <= tier.maxLevel) ??
    LEVEL_TIERS[0];
  if (!levelTier) {
    throw new Error('LEVEL_TIERS configuration is empty');
  }

  // A partir del Reset 10 (Mítico), añade una estrella por cada decena extra (20, 30, etc.)
  const mythicStars = safeReset > 10 ? Math.floor((safeReset - 10) / 10) : 0;

  return {
    username,
    resetCount: safeReset,
    level: safeLevel,
    resetTag: safeReset > 0 ? `[ ${safeReset} ]` : null,
    resetTier,
    levelTier,
    mythicStars,
    canTriggerReset: safeLevel === MAX_PLAYER_LEVEL
  };
}
