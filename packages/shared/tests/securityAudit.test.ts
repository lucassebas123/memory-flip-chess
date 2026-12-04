// ==============================================================================
// AUDITORÍA AUTOMATIZADA DE SEGURIDAD Y ANTI-TRAMPAS
// Verifica tres garantías críticas antes de pasar a producción:
// 1. Política Zero-Leak: ninguna ficha HIDDEN filtra su itemCode en ningún turno.
// 2. Validación Zod: payloads maliciosos, coordenadas fuera de rango y nombres
//    inválidos son rechazados antes de alcanzar la máquina de estados.
// 3. Integridad de progresión: ningún multiplicador de XP altera jamás los RP.
// ==============================================================================

import { describe, expect, it } from 'vitest';
import {
  calculateMatchRewards,
  createInitialRoomState,
  handleFlipTile,
  parseClientMessage,
  resolveMemorizationLock,
  sanitizeGameStateForClient,
  startMatch
} from '../src/index';
import type { PlayerSlot } from '../src/index';

function makeSlot(side: 'LEFT' | 'RIGHT'): PlayerSlot {
  return {
    userId: side === 'LEFT' ? '11111111-1111-4111-8111-111111111111' : '22222222-2222-4222-8222-222222222222',
    username: `User_${side}`,
    side,
    isBot: false,
    botDifficulty: null,
    isReady: true,
    isConnected: true,
    level: 50,
    resetCount: 3,
    activeBadge: null,
    capturedPairs: [],
    turnsTaken: 0,
    currentCombo: 0,
    maxCombo: 0,
    totalMoveTimeMs: 0
  };
}

describe('securityAudit', () => {
  it('certifica Zero-Leak durante múltiples turnos con aciertos y fallos', () => {
    const lobby = createInitialRoomState({ roomId: 'AUDIT1', boardSize: 54 });
    lobby.players.LEFT = makeSlot('LEFT');
    lobby.players.RIGHT = makeSlot('RIGHT');
    let state = startMatch(lobby, 1000, { forcedStartingSide: 'LEFT' }).state;

    // Verificar estado inicial: las 54 fichas ocultas tienen itemCode === null
    const initialPub = sanitizeGameStateForClient(state);
    expect(initialPub.tiles.filter((t) => t.itemCode !== null)).toHaveLength(0);

    // Simular 10 jugadas aleatorias y comprobar invariante Zero-Leak tras cada paso
    for (let step = 0; step < 10; step += 1) {
      const hidden = state.tiles.filter((t) => t.status === 'HIDDEN');
      if (hidden.length < 2) break;
      const first = hidden[0]!;
      const second = hidden[1]!;

      state = handleFlipTile(state, state.activeSide, first.slotId, 2000 + step * 5000).state;
      const pub1 = sanitizeGameStateForClient(state);
      for (const tile of pub1.tiles) {
        if (tile.status === 'HIDDEN') expect(tile.itemCode).toBeNull();
      }

      state = handleFlipTile(state, state.activeSide, second.slotId, 2200 + step * 5000).state;
      const pub2 = sanitizeGameStateForClient(state);
      for (const tile of pub2.tiles) {
        if (tile.status === 'HIDDEN') expect(tile.itemCode).toBeNull();
      }

      if (state.phase === 'LOCKED_MEMORIZATION') {
        state = resolveMemorizationLock(state, 4500 + step * 5000).state;
        const pub3 = sanitizeGameStateForClient(state);
        for (const tile of pub3.tiles) {
          if (tile.status === 'HIDDEN') expect(tile.itemCode).toBeNull();
        }
      }
    }
  });

  it('rechaza payloads malformados, coordenadas fuera de rango y niveles adulterados', () => {
    // Coordenada negativa o superior a 53
    expect(parseClientMessage({ type: 'FLIP_TILE', slotId: -1 }).success).toBe(false);
    expect(parseClientMessage({ type: 'FLIP_TILE', slotId: 54 }).success).toBe(false);
    expect(parseClientMessage({ type: 'FLIP_TILE', slotId: 1.5 }).success).toBe(false);

    // Nivel superior al tope 100 o UUID inválido
    expect(
      parseClientMessage({
        type: 'JOIN_ROOM',
        username: 'Hacker',
        userId: 'not-a-uuid',
        level: 10,
        resetCount: 0,
        activeBadge: null
      }).success
    ).toBe(false);

    expect(
      parseClientMessage({
        type: 'JOIN_ROOM',
        username: 'Hacker',
        userId: null,
        level: 101,
        resetCount: 0,
        activeBadge: null
      }).success
    ).toBe(false);

    // Tamaño de tablero fuera de los oficiales (52 o 54)
    expect(
      parseClientMessage({
        type: 'CONFIGURE_ROOM',
        mode: 'CLASSIC',
        boardSize: 64,
        deckId: 'fruits_classic'
      }).success
    ).toBe(false);
  });

  it('garantiza que un bono extremo de XP nunca altera los RP del ranking competitivo', () => {
    const base = calculateMatchRewards({
      outcome: 'WIN',
      pairsCaptured: 15,
      maxComboStreak: 3,
      isOnlineMatch: true,
      consecutiveWinsAfterMatch: 1,
      activeXpBoostMultiplier: 1.0,
      isXpBoostActive: false
    });

    const boosted = calculateMatchRewards({
      outcome: 'WIN',
      pairsCaptured: 15,
      maxComboStreak: 3,
      isOnlineMatch: true,
      consecutiveWinsAfterMatch: 1,
      activeXpBoostMultiplier: 2.0,
      isXpBoostActive: true
    });

    expect(boosted.finalXp).toBe(base.finalXp * 2);
    expect(boosted.rankingPoints).toBe(base.rankingPoints);
  });
});
