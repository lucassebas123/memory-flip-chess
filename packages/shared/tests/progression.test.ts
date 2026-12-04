// ==============================================================================
// PRUEBAS UNITARIAS: NIVELES (1..100), RESETS, BONO X2 XP Y RANKING RP
// ==============================================================================

import { describe, expect, it } from 'vitest';
import {
  applyXpToLevel,
  calculateMatchRewards,
  executePrestigeReset,
  getTotalXpForFullResetCycle,
  resolvePlayerPresentation
} from '../src/index';

describe('progressionCalculator', () => {
  it('calcula exactamente 82.665 XP para subir de Nivel 1 a Nivel 100', () => {
    expect(getTotalXpForFullResetCycle()).toBe(82665);

    const progress = applyXpToLevel(1, 0, 82665);
    expect(progress.newLevel).toBe(100);
    expect(progress.canTriggerReset).toBe(true);
    expect(progress.levelsGained).toBe(99);
  });

  it('impide superar el nivel 100 y permite ejecutar Reset reiniciando a Nivel 1', () => {
    const capped = applyXpToLevel(99, 1000, 999999);
    expect(capped.newLevel).toBe(100);
    expect(capped.canTriggerReset).toBe(true);

    // Error si intenta resetear por debajo del nivel 100
    expect(() => executePrestigeReset(99, 0)).toThrow();

    // Reset válido en nivel 100
    const afterReset = executePrestigeReset(100, 2);
    expect(afterReset).toEqual({
      newLevel: 1,
      newCurrentXp: 0,
      newResetCount: 3
    });
  });

  it('el bono x2 de Rey Semanal multiplica únicamente la XP y jamás los RP', () => {
    const withBoost = calculateMatchRewards({
      outcome: 'WIN',
      pairsCaptured: 14,
      maxComboStreak: 4,
      isOnlineMatch: true,
      consecutiveWinsAfterMatch: 2,
      activeXpBoostMultiplier: 2.0,
      isXpBoostActive: true
    });

    // Base XP: 150 (win) + 14*5 (70) + 25 (combo >= 3) = 245 -> x2 = 490
    expect(withBoost.baseXp).toBe(245);
    expect(withBoost.appliedXpMultiplier).toBe(2.0);
    expect(withBoost.finalXp).toBe(490);
    // RP: 30 (win) + 5 (racha) = 35 (NUNCA multiplicado por 2)
    expect(withBoost.rankingPoints).toBe(35);
  });

  it('las partidas contra Bot otorgan 50% de XP y 0 RP', () => {
    const botMatch = calculateMatchRewards({
      outcome: 'WIN',
      pairsCaptured: 10,
      maxComboStreak: 2,
      isOnlineMatch: false,
      consecutiveWinsAfterMatch: 5,
      activeXpBoostMultiplier: 2.0,
      isXpBoostActive: true
    });

    // Base online sería 150 + 50 = 200 -> 50% Bot = 100 -> x2 boost activo = 200
    expect(botMatch.baseXp).toBe(100);
    expect(botMatch.finalXp).toBe(200);
    expect(botMatch.rankingPoints).toBe(0);
  });

  it('resuelve correctamente placas, colores de Reset y estrellas Míticas', () => {
    const beginner = resolvePlayerPresentation('Alex', 0, 12);
    expect(beginner.resetTag).toBeNull();
    expect(beginner.resetTier.id).toBe('aspirant');
    expect(beginner.levelTier.id).toBe('beginner');

    const elite3 = resolvePlayerPresentation('Alex', 3, 74);
    expect(elite3.resetTag).toBe('[ 3 ]');
    expect(elite3.resetTier.id).toBe('elite_3');
    expect(elite3.levelTier.id).toBe('master');

    const mythicVeteran = resolvePlayerPresentation('Alex', 25, 100);
    expect(mythicVeteran.resetTag).toBe('[ 25 ]');
    expect(mythicVeteran.resetTier.id).toBe('mythic');
    expect(mythicVeteran.mythicStars).toBe(1);
    expect(mythicVeteran.canTriggerReset).toBe(true);
  });
});
