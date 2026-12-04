// ==============================================================================
// MOTOR DE JUEGO PURO Y DETERMINISTA (MÁQUINA DE ESTADOS FINITA)
// Todas las transiciones son funciones puras: reciben el estado actual y devuelven
// un nuevo estado inmutable junto con los efectos secundarios a despachar.
// ==============================================================================

import {
  BLITZ_TURN_LIMIT_MS,
  CHAIN_STEAL_STREAK_INTERVAL,
  CHAIN_TURN_LIMITS_MS,
  DISCONNECT_GRACE_PERIOD_MS,
  MEMORIZATION_LOCK_MS
} from '../constants/board';
import { DEFAULT_DECK_ID } from '../constants/decks';
import type {
  BoardSize,
  GameMode,
  InternalGameState,
  InternalTile,
  PlayerSide,
  PlayerSlot,
  PublicGameState
} from '../types/game';
import type { EngineEffect } from '../types/protocol';
import { generateBoardTiles, getCryptoRandomInt } from './boardGenerator';

/** Resultado estándar de cualquier transición ejecutada por el motor */
export interface EngineTransitionResult {
  state: InternalGameState;
  effects: EngineEffect[];
  accepted: boolean;
  errorReason?: string;
}

/** Devuelve el costado contrario al recibido */
export function getOppositeSide(side: PlayerSide): PlayerSide {
  return side === 'LEFT' ? 'RIGHT' : 'LEFT';
}

/** Calcula el límite de tiempo de turno (ms) según el modo y la cadena actual */
export function computeTurnDeadline(
  mode: GameMode,
  chainStep: number,
  nowMs: number
): number | null {
  if (mode === 'BLITZ') {
    return nowMs + BLITZ_TURN_LIMIT_MS;
  }
  if (mode === 'CHAIN') {
    const index = Math.min(chainStep, CHAIN_TURN_LIMITS_MS.length - 1);
    const limit = CHAIN_TURN_LIMITS_MS[index] ?? 2000;
    return nowMs + limit;
  }
  return null;
}

/**
 * Aplica la Política Zero-Leak al estado del juego.
 * Elimina el atributo itemCode de toda ficha en estado HIDDEN antes de enviarla al cliente.
 */
export function sanitizeGameStateForClient(state: InternalGameState): PublicGameState {
  return {
    ...state,
    tiles: state.tiles.map((tile) => ({
      slotId: tile.slotId,
      row: tile.row,
      col: tile.col,
      rowLength: tile.rowLength,
      offsetHalf: tile.offsetHalf,
      status: tile.status,
      capturedBy: tile.capturedBy,
      // REGLA CRÍTICA DE SEGURIDAD: las fichas ocultas siempre viajan con itemCode: null
      itemCode: tile.status === 'HIDDEN' ? null : tile.itemCode
    }))
  };
}

/** Crea el estado inicial de una sala nueva en fase LOBBY */
export function createInitialRoomState(params: {
  roomId: string;
  mode?: GameMode;
  boardSize?: BoardSize;
  deckId?: string;
}): InternalGameState {
  const boardSize = params.boardSize ?? 52;
  return {
    roomId: params.roomId,
    mode: params.mode ?? 'CLASSIC',
    boardSize,
    deckId: params.deckId ?? DEFAULT_DECK_ID,
    phase: 'LOBBY',
    players: {
      LEFT: null,
      RIGHT: null
    },
    activeSide: 'LEFT',
    tiles: [],
    selectedSlotIds: [],
    turnNumber: 0,
    totalPairs: boardSize / 2,
    winnerSide: null,
    isDraw: false,
    finishReason: null,
    memorizationUnlockAt: null,
    turnDeadlineAt: null,
    turnStartedAt: null,
    disconnectedSide: null,
    disconnectDeadlineAt: null,
    phaseBeforePause: null,
    chainStep: 0,
    startedAt: null,
    endedAt: null
  };
}

/** Inicia una partida nueva generando el tablero criptográfico y sorteando el turno inicial */
export function startMatch(
  state: InternalGameState,
  nowMs: number,
  options?: {
    customTiles?: InternalTile[];
    forcedStartingSide?: PlayerSide;
  }
): EngineTransitionResult {
  const leftPlayer = state.players.LEFT;
  const rightPlayer = state.players.RIGHT;

  if (!leftPlayer || !rightPlayer) {
    return {
      state,
      effects: [],
      accepted: false,
      errorReason: 'BOTH_PLAYERS_REQUIRED'
    };
  }

  // Sorteo aleatorio criptográfico del primer turno (o forzado en revanchas/pruebas)
  const startingSide: PlayerSide =
    options?.forcedStartingSide ?? (getCryptoRandomInt(2) === 0 ? 'LEFT' : 'RIGHT');

  const tiles = options?.customTiles ?? generateBoardTiles(state.boardSize, state.deckId);

  const resetPlayer = (player: PlayerSlot): PlayerSlot => ({
    ...player,
    capturedPairs: [],
    turnsTaken: 0,
    currentCombo: 0,
    maxCombo: 0,
    totalMoveTimeMs: 0
  });

  const nextState: InternalGameState = {
    ...state,
    phase: 'WAITING_FIRST_FLIP',
    players: {
      LEFT: resetPlayer(leftPlayer),
      RIGHT: resetPlayer(rightPlayer)
    },
    activeSide: startingSide,
    tiles,
    selectedSlotIds: [],
    turnNumber: 1,
    totalPairs: state.boardSize / 2,
    winnerSide: null,
    isDraw: false,
    finishReason: null,
    memorizationUnlockAt: null,
    turnDeadlineAt: computeTurnDeadline(state.mode, 0, nowMs),
    turnStartedAt: nowMs,
    disconnectedSide: null,
    disconnectDeadlineAt: null,
    phaseBeforePause: null,
    chainStep: 0,
    startedAt: nowMs,
    endedAt: null
  };

  return { state: nextState, effects: [], accepted: true };
}

/**
 * Procesa el intento de volteo de una ficha por parte de un jugador.
 * Valida turno activo, fase permitida, existencia de la casilla y estado HIDDEN.
 */
export function handleFlipTile(
  state: InternalGameState,
  side: PlayerSide,
  slotId: number,
  nowMs: number
): EngineTransitionResult {
  // 1. Validar que la sala esté esperando una jugada
  if (state.phase !== 'WAITING_FIRST_FLIP' && state.phase !== 'WAITING_SECOND_FLIP') {
    return { state, effects: [], accepted: false, errorReason: 'BOARD_LOCKED' };
  }

  // 2. Validar que el evento provenga del jugador con el turno activo
  if (state.activeSide !== side) {
    return { state, effects: [], accepted: false, errorReason: 'NOT_YOUR_TURN' };
  }

  // 3. Validar coordenada existente y que la ficha esté boca abajo (HIDDEN)
  const targetTile = state.tiles[slotId];
  if (!targetTile || targetTile.status !== 'HIDDEN') {
    return { state, effects: [], accepted: false, errorReason: 'INVALID_TILE_STATE' };
  }

  // 4. Evitar doble clic sobre la misma casilla en la segunda jugada
  if (state.selectedSlotIds.includes(slotId)) {
    return { state, effects: [], accepted: false, errorReason: 'DUPLICATE_TILE_SELECTION' };
  }

  // Clonamos las fichas actualizando el estado de la casilla elegida a REVEALED_TEMP
  const updatedTiles: InternalTile[] = state.tiles.map((tile) =>
    tile.slotId === slotId ? { ...tile, status: 'REVEALED_TEMP' } : tile
  );

  const revealEffect: EngineEffect = {
    type: 'TILE_REVEALED',
    slotId,
    itemCode: targetTile.itemCode,
    bySide: side
  };

  // --- CASO 1: PRIMERA FICHA DEL TURNO ---
  if (state.phase === 'WAITING_FIRST_FLIP') {
    const nextState: InternalGameState = {
      ...state,
      phase: 'WAITING_SECOND_FLIP',
      tiles: updatedTiles,
      selectedSlotIds: [slotId]
    };
    return {
      state: nextState,
      effects: [revealEffect],
      accepted: true
    };
  }

  // --- CASO 2: SEGUNDA FICHA DEL TURNO -> EVALUACIÓN DE PAR ---
  const firstSlotId = state.selectedSlotIds[0];
  if (firstSlotId === undefined) {
    return { state, effects: [], accepted: false, errorReason: 'MISSING_FIRST_SELECTION' };
  }

  const firstTile = updatedTiles[firstSlotId];
  const secondTile = updatedTiles[slotId];
  if (!firstTile || !secondTile) {
    return { state, effects: [], accepted: false, errorReason: 'CORRUPTED_SELECTION' };
  }

  const activePlayer = state.players[side];
  const opponentSide = getOppositeSide(side);
  const opponentPlayer = state.players[opponentSide];
  if (!activePlayer || !opponentPlayer) {
    return { state, effects: [], accepted: false, errorReason: 'MISSING_PLAYERS' };
  }

  const moveElapsedMs = state.turnStartedAt !== null ? Math.max(0, nowMs - state.turnStartedAt) : 0;
  const isMatch = firstTile.itemCode === secondTile.itemCode;

  // --- SUBCASO A: ACIERTO ---
  if (isMatch) {
    const capturedTiles: InternalTile[] = updatedTiles.map((tile) =>
      tile.slotId === firstSlotId || tile.slotId === slotId
        ? { ...tile, status: 'CAPTURED', capturedBy: side }
        : tile
    );

    const nextCombo = activePlayer.currentCombo + 1;
    const nextMaxCombo = Math.max(activePlayer.maxCombo, nextCombo);
    const nextChainStep = state.mode === 'CHAIN' ? state.chainStep + 1 : 0;

    const nextActiveCaptured = [...activePlayer.capturedPairs, firstTile.itemCode];
    const nextOpponentCaptured = [...opponentPlayer.capturedPairs];
    let stolenFromOpponent = false;

    // Regla especial del Modo Cadena (CHAIN): cada 3 aciertos seguidos roba 1 par del rival
    if (
      state.mode === 'CHAIN' &&
      nextChainStep > 0 &&
      nextChainStep % CHAIN_STEAL_STREAK_INTERVAL === 0 &&
      nextOpponentCaptured.length > 0
    ) {
      const stolenItem = nextOpponentCaptured.pop();
      if (stolenItem !== undefined) {
        nextActiveCaptured.push(stolenItem);
        stolenFromOpponent = true;
      }
    }

    const updatedActivePlayer: PlayerSlot = {
      ...activePlayer,
      capturedPairs: nextActiveCaptured,
      turnsTaken: activePlayer.turnsTaken + 1,
      currentCombo: nextCombo,
      maxCombo: nextMaxCombo,
      totalMoveTimeMs: activePlayer.totalMoveTimeMs + moveElapsedMs
    };

    const updatedOpponentPlayer: PlayerSlot = {
      ...opponentPlayer,
      capturedPairs: nextOpponentCaptured
    };

    const nextPlayers: Record<PlayerSide, PlayerSlot | null> = {
      LEFT: side === 'LEFT' ? updatedActivePlayer : updatedOpponentPlayer,
      RIGHT: side === 'RIGHT' ? updatedActivePlayer : updatedOpponentPlayer
    };

    const totalCapturedCount = nextActiveCaptured.length + nextOpponentCaptured.length;
    const isBoardCleared = totalCapturedCount >= state.totalPairs;

    const matchEffect: EngineEffect = {
      type: 'PAIR_MATCHED',
      slotIds: [firstSlotId, slotId],
      itemCode: firstTile.itemCode,
      bySide: side,
      comboStreak: nextCombo,
      stolenFromOpponent
    };

    if (isBoardCleared) {
      const leftScore = nextPlayers.LEFT?.capturedPairs.length ?? 0;
      const rightScore = nextPlayers.RIGHT?.capturedPairs.length ?? 0;
      const isDraw = leftScore === rightScore;
      const winnerSide: PlayerSide | null = isDraw
        ? null
        : leftScore > rightScore
          ? 'LEFT'
          : 'RIGHT';

      const finishedState: InternalGameState = {
        ...state,
        phase: 'FINISHED',
        players: nextPlayers,
        tiles: capturedTiles,
        selectedSlotIds: [],
        winnerSide,
        isDraw,
        finishReason: 'ALL_PAIRS_CAPTURED',
        turnDeadlineAt: null,
        endedAt: nowMs
      };

      const finishEffect: EngineEffect = {
        type: 'MATCH_FINISHED',
        winnerSide,
        isDraw,
        reason: 'ALL_PAIRS_CAPTURED'
      };

      return {
        state: finishedState,
        effects: [revealEffect, matchEffect, finishEffect],
        accepted: true
      };
    }

    // Regla de continuidad: quien acierta conserva el turno
    const nextState: InternalGameState = {
      ...state,
      phase: 'WAITING_FIRST_FLIP',
      players: nextPlayers,
      activeSide: side,
      tiles: capturedTiles,
      selectedSlotIds: [],
      turnNumber: state.turnNumber + 1,
      chainStep: nextChainStep,
      turnStartedAt: nowMs,
      turnDeadlineAt: computeTurnDeadline(state.mode, nextChainStep, nowMs)
    };

    return {
      state: nextState,
      effects: [revealEffect, matchEffect],
      accepted: true
    };
  }

  // --- SUBCASO B: FALLO -> BLOQUEO DE MEMORIZACIÓN POR 2.0 SEGUNDOS ---
  const updatedActivePlayer: PlayerSlot = {
    ...activePlayer,
    turnsTaken: activePlayer.turnsTaken + 1,
    currentCombo: 0,
    totalMoveTimeMs: activePlayer.totalMoveTimeMs + moveElapsedMs
  };

  const nextPlayers: Record<PlayerSide, PlayerSlot | null> = {
    LEFT: side === 'LEFT' ? updatedActivePlayer : state.players.LEFT,
    RIGHT: side === 'RIGHT' ? updatedActivePlayer : state.players.RIGHT
  };

  const lockedState: InternalGameState = {
    ...state,
    phase: 'LOCKED_MEMORIZATION',
    players: nextPlayers,
    tiles: updatedTiles,
    selectedSlotIds: [firstSlotId, slotId],
    memorizationUnlockAt: nowMs + MEMORIZATION_LOCK_MS,
    turnDeadlineAt: null,
    chainStep: 0
  };

  const mismatchEffect: EngineEffect = {
    type: 'PAIR_MISMATCHED',
    slotIds: [firstSlotId, slotId],
    bySide: side,
    lockDurationMs: MEMORIZATION_LOCK_MS
  };

  return {
    state: lockedState,
    effects: [revealEffect, mismatchEffect],
    accepted: true
  };
}

/**
 * Resuelve el fin del temporizador de memorización tras un fallo:
 * vuelve a ocultar las dos fichas reveladas y transfiere el turno al oponente.
 */
export function resolveMemorizationLock(
  state: InternalGameState,
  nowMs: number
): EngineTransitionResult {
  if (state.phase !== 'LOCKED_MEMORIZATION') {
    return { state, effects: [], accepted: false, errorReason: 'NOT_IN_MEMORIZATION_LOCK' };
  }

  const hiddenSlotIds = [...state.selectedSlotIds];
  const nextActiveSide = getOppositeSide(state.activeSide);

  const nextTiles: InternalTile[] = state.tiles.map((tile) =>
    hiddenSlotIds.includes(tile.slotId) ? { ...tile, status: 'HIDDEN' } : tile
  );

  const nextState: InternalGameState = {
    ...state,
    phase: 'WAITING_FIRST_FLIP',
    activeSide: nextActiveSide,
    tiles: nextTiles,
    selectedSlotIds: [],
    turnNumber: state.turnNumber + 1,
    memorizationUnlockAt: null,
    turnStartedAt: nowMs,
    turnDeadlineAt: computeTurnDeadline(state.mode, 0, nowMs),
    chainStep: 0
  };

  return {
    state: nextState,
    effects: [
      {
        type: 'TILES_HIDDEN',
        slotIds: hiddenSlotIds,
        nextActiveSide
      }
    ],
    accepted: true
  };
}

/**
 * Aplica el vencimiento de turno en modos Contrarreloj (BLITZ) o Cadena (CHAIN).
 * Si había una ficha abierta temporalmente, la oculta y cede el turno al rival.
 */
export function handleTurnTimeout(
  state: InternalGameState,
  nowMs: number
): EngineTransitionResult {
  if (state.phase !== 'WAITING_FIRST_FLIP' && state.phase !== 'WAITING_SECOND_FLIP') {
    return { state, effects: [], accepted: false, errorReason: 'NO_ACTIVE_TURN' };
  }

  const timedOutSide = state.activeSide;
  const nextActiveSide = getOppositeSide(timedOutSide);
  const hiddenSlotIds = [...state.selectedSlotIds];

  const nextTiles: InternalTile[] = state.tiles.map((tile) =>
    hiddenSlotIds.includes(tile.slotId) ? { ...tile, status: 'HIDDEN' } : tile
  );

  const timedOutPlayer = state.players[timedOutSide];
  const updatedTimedOutPlayer: PlayerSlot | null = timedOutPlayer
    ? {
        ...timedOutPlayer,
        turnsTaken: timedOutPlayer.turnsTaken + 1,
        currentCombo: 0
      }
    : null;

  const nextPlayers: Record<PlayerSide, PlayerSlot | null> = {
    LEFT: timedOutSide === 'LEFT' ? updatedTimedOutPlayer : state.players.LEFT,
    RIGHT: timedOutSide === 'RIGHT' ? updatedTimedOutPlayer : state.players.RIGHT
  };

  const nextState: InternalGameState = {
    ...state,
    phase: 'WAITING_FIRST_FLIP',
    players: nextPlayers,
    activeSide: nextActiveSide,
    tiles: nextTiles,
    selectedSlotIds: [],
    turnNumber: state.turnNumber + 1,
    turnStartedAt: nowMs,
    turnDeadlineAt: computeTurnDeadline(state.mode, 0, nowMs),
    chainStep: 0
  };

  const effects: EngineEffect[] = [];
  if (hiddenSlotIds.length > 0) {
    effects.push({ type: 'TILES_HIDDEN', slotIds: hiddenSlotIds, nextActiveSide });
  }
  effects.push({ type: 'TURN_TIMED_OUT', timedOutSide, nextActiveSide });

  return { state: nextState, effects, accepted: true };
}

/** Pausa la partida ante la desconexión de un jugador iniciando el tiempo de gracia de 30s */
export function handlePlayerDisconnect(
  state: InternalGameState,
  side: PlayerSide,
  nowMs: number
): EngineTransitionResult {
  const player = state.players[side];
  if (!player) {
    return { state, effects: [], accepted: false, errorReason: 'PLAYER_NOT_FOUND' };
  }

  const updatedPlayers: Record<PlayerSide, PlayerSlot | null> = {
    ...state.players,
    [side]: { ...player, isConnected: false }
  };

  // Si aún estamos en el lobby o ya terminó la partida, solo marcamos desconexión
  if (state.phase === 'LOBBY' || state.phase === 'FINISHED') {
    return {
      state: { ...state, players: updatedPlayers },
      effects: [],
      accepted: true
    };
  }

  const nextState: InternalGameState = {
    ...state,
    phase: 'PAUSED_DISCONNECT',
    players: updatedPlayers,
    disconnectedSide: side,
    disconnectDeadlineAt: nowMs + DISCONNECT_GRACE_PERIOD_MS,
    phaseBeforePause: state.phase === 'PAUSED_DISCONNECT' ? state.phaseBeforePause : state.phase
  };

  return { state: nextState, effects: [], accepted: true };
}

/** Reanuda la partida si el jugador desconectado regresa dentro del período de gracia */
export function handlePlayerReconnect(
  state: InternalGameState,
  side: PlayerSide,
  nowMs: number
): EngineTransitionResult {
  const player = state.players[side];
  if (!player) {
    return { state, effects: [], accepted: false, errorReason: 'PLAYER_NOT_FOUND' };
  }

  const updatedPlayers: Record<PlayerSide, PlayerSlot | null> = {
    ...state.players,
    [side]: { ...player, isConnected: true }
  };

  if (state.phase !== 'PAUSED_DISCONNECT' || state.disconnectedSide !== side) {
    return {
      state: { ...state, players: updatedPlayers },
      effects: [],
      accepted: true
    };
  }

  const resumedPhase = state.phaseBeforePause ?? 'WAITING_FIRST_FLIP';
  const nextState: InternalGameState = {
    ...state,
    phase: resumedPhase,
    players: updatedPlayers,
    disconnectedSide: null,
    disconnectDeadlineAt: null,
    phaseBeforePause: null,
    turnDeadlineAt:
      resumedPhase === 'WAITING_FIRST_FLIP' || resumedPhase === 'WAITING_SECOND_FLIP'
        ? computeTurnDeadline(state.mode, state.chainStep, nowMs)
        : null
  };

  return { state: nextState, effects: [], accepted: true };
}

/** Declara victoria técnica por abandono cuando vence el plazo de reconexión */
export function resolveDisconnectForfeit(
  state: InternalGameState,
  nowMs: number
): EngineTransitionResult {
  if (state.phase !== 'PAUSED_DISCONNECT' || !state.disconnectedSide) {
    return { state, effects: [], accepted: false, errorReason: 'NOT_PAUSED_FOR_DISCONNECT' };
  }

  const winnerSide = getOppositeSide(state.disconnectedSide);
  const finishedState: InternalGameState = {
    ...state,
    phase: 'FINISHED',
    winnerSide,
    isDraw: false,
    finishReason: 'FORFEIT',
    disconnectDeadlineAt: null,
    endedAt: nowMs
  };

  return {
    state: finishedState,
    effects: [
      {
        type: 'MATCH_FINISHED',
        winnerSide,
        isDraw: false,
        reason: 'FORFEIT'
      }
    ],
    accepted: true
  };
}
