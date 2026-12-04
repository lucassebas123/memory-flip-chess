// ==============================================================================
// PRUEBAS UNITARIAS: MÁQUINA DE ESTADOS, REGLAS Y POLÍTICA ZERO-LEAK
// ==============================================================================

import { describe, expect, it } from 'vitest';
import {
  buildBoardCoordinates,
  createInitialRoomState,
  handleFlipTile,
  handlePlayerDisconnect,
  handlePlayerReconnect,
  handleTurnTimeout,
  resolveDisconnectForfeit,
  resolveMemorizationLock,
  sanitizeGameStateForClient,
  startMatch
} from '../src/index';
import type { BoardSize, GameMode, InternalTile, PlayerSlot } from '../src/index';

/** Crea un jugador de prueba con valores iniciales válidos */
function makePlayer(side: 'LEFT' | 'RIGHT', username: string): PlayerSlot {
  return {
    userId: side === 'LEFT' ? '11111111-1111-4111-8111-111111111111' : '22222222-2222-4222-8222-222222222222',
    username,
    side,
    isBot: false,
    botDifficulty: null,
    isReady: true,
    isConnected: true,
    level: 10,
    resetCount: 1,
    activeBadge: null,
    capturedPairs: [],
    turnsTaken: 0,
    currentCombo: 0,
    maxCombo: 0,
    totalMoveTimeMs: 0
  };
}

/** Construye un tablero determinista donde los pares están en casillas contiguas (0-1, 2-3, ...) */
function makeDeterministicTiles(boardSize: BoardSize): InternalTile[] {
  const coords = buildBoardCoordinates(boardSize);
  return coords.map((coord, idx) => ({
    ...coord,
    itemCode: `fruit_${Math.floor(idx / 2)}`,
    status: 'HIDDEN',
    capturedBy: null
  }));
}

/** Prepara una sala ya iniciada con turno forzado para LEFT */
function setupActiveMatch(mode: GameMode = 'CLASSIC', boardSize: BoardSize = 52) {
  const lobby = createInitialRoomState({ roomId: 'ROOM01', mode, boardSize });
  lobby.players.LEFT = makePlayer('LEFT', 'Alice');
  lobby.players.RIGHT = makePlayer('RIGHT', 'Bob');
  const started = startMatch(lobby, 1000, {
    customTiles: makeDeterministicTiles(boardSize),
    forcedStartingSide: 'LEFT'
  });
  return started.state;
}

describe('gameEngine', () => {
  it('aplica la política Zero-Leak ocultando itemCode en fichas HIDDEN', () => {
    let state = setupActiveMatch();
    const initialPublic = sanitizeGameStateForClient(state);
    expect(initialPublic.tiles.every((t) => t.itemCode === null)).toBe(true);

    // Voltear la casilla 0 revela únicamente su código, el resto sigue en null
    state = handleFlipTile(state, 'LEFT', 0, 1200).state;
    const afterFirstFlip = sanitizeGameStateForClient(state);
    expect(afterFirstFlip.tiles[0]?.itemCode).toBe('fruit_0');
    expect(afterFirstFlip.tiles[1]?.itemCode).toBeNull();
  });

  it('conserva el turno al acertar un par y rechaza clics inválidos', () => {
    let state = setupActiveMatch();

    // Rechaza clic fuera de turno (RIGHT intenta jugar cuando toca LEFT)
    const wrongTurn = handleFlipTile(state, 'RIGHT', 0, 1100);
    expect(wrongTurn.accepted).toBe(false);
    expect(wrongTurn.errorReason).toBe('NOT_YOUR_TURN');

    // LEFT voltea casilla 0
    const flip1 = handleFlipTile(state, 'LEFT', 0, 1200);
    expect(flip1.accepted).toBe(true);
    state = flip1.state;

    // Rechaza doble clic sobre la misma casilla
    const duplicate = handleFlipTile(state, 'LEFT', 0, 1300);
    expect(duplicate.accepted).toBe(false);

    // LEFT voltea casilla 1 (pareja exacta de fruit_0)
    const flip2 = handleFlipTile(state, 'LEFT', 1, 1500);
    expect(flip2.accepted).toBe(true);
    state = flip2.state;

    expect(state.phase).toBe('WAITING_FIRST_FLIP');
    expect(state.activeSide).toBe('LEFT');
    expect(state.players.LEFT?.capturedPairs).toEqual(['fruit_0']);
    expect(state.players.LEFT?.currentCombo).toBe(1);
    expect(state.tiles[0]?.status).toBe('CAPTURED');
    expect(state.tiles[1]?.status).toBe('CAPTURED');
  });

  it('bloquea el tablero por memorización al fallar y cambia el turno al resolverse', () => {
    let state = setupActiveMatch();

    // Voltear casilla 0 (fruit_0) y casilla 2 (fruit_1) -> fallo
    state = handleFlipTile(state, 'LEFT', 0, 1100).state;
    const mismatch = handleFlipTile(state, 'LEFT', 2, 1300);
    state = mismatch.state;

    expect(state.phase).toBe('LOCKED_MEMORIZATION');
    expect(state.memorizationUnlockAt).toBe(3300);

    // Durante el bloqueo no se permite voltear ninguna ficha
    const blockedClick = handleFlipTile(state, 'LEFT', 4, 1500);
    expect(blockedClick.accepted).toBe(false);
    expect(blockedClick.errorReason).toBe('BOARD_LOCKED');

    // Al cumplirse el tiempo, las fichas vuelven a HIDDEN y el turno pasa a RIGHT
    const resolved = resolveMemorizationLock(state, 3300);
    state = resolved.state;

    expect(state.phase).toBe('WAITING_FIRST_FLIP');
    expect(state.activeSide).toBe('RIGHT');
    expect(state.tiles[0]?.status).toBe('HIDDEN');
    expect(state.tiles[2]?.status).toBe('HIDDEN');
  });

  it('maneja empate exacto 13-13 en tablero de 52 casillas', () => {
    let state = setupActiveMatch('CLASSIC', 52);
    let now = 2000;

    // LEFT captura los primeros 13 pares (slots 0..25)
    for (let pair = 0; pair < 13; pair += 1) {
      state = handleFlipTile(state, 'LEFT', pair * 2, now).state;
      state = handleFlipTile(state, 'LEFT', pair * 2 + 1, now + 100).state;
      now += 200;
    }

    // LEFT falla intencionalmente para ceder el turno a RIGHT
    state = handleFlipTile(state, 'LEFT', 26, now).state;
    state = handleFlipTile(state, 'LEFT', 28, now + 100).state;
    state = resolveMemorizationLock(state, now + 2200).state;
    now += 2500;

    // RIGHT captura los 13 pares restantes (slots 26..51)
    for (let pair = 13; pair < 26; pair += 1) {
      state = handleFlipTile(state, 'RIGHT', pair * 2, now).state;
      state = handleFlipTile(state, 'RIGHT', pair * 2 + 1, now + 100).state;
      now += 200;
    }

    expect(state.phase).toBe('FINISHED');
    expect(state.isDraw).toBe(true);
    expect(state.winnerSide).toBeNull();
    expect(state.players.LEFT?.capturedPairs).toHaveLength(13);
    expect(state.players.RIGHT?.capturedPairs).toHaveLength(13);
  });

  it('oculta la ficha temporal y cede el turno al vencer el temporizador en modo BLITZ', () => {
    let state = setupActiveMatch('BLITZ', 52);
    state = handleFlipTile(state, 'LEFT', 0, 1200).state;
    expect(state.phase).toBe('WAITING_SECOND_FLIP');

    const timedOut = handleTurnTimeout(state, 6500);
    state = timedOut.state;

    expect(state.activeSide).toBe('RIGHT');
    expect(state.tiles[0]?.status).toBe('HIDDEN');
    expect(state.selectedSlotIds).toEqual([]);
  });

  it('roba 1 par del oponente al encadenar 3 aciertos seguidos en modo CHAIN', () => {
    let state = setupActiveMatch('CHAIN', 52);
    // Simulamos que RIGHT ya tiene 1 par capturado en su ranura
    if (state.players.RIGHT) {
      state.players.RIGHT.capturedPairs = ['stolen_target'];
    }

    // LEFT encadena 3 pares seguidos (0-1, 2-3, 4-5)
    state = handleFlipTile(state, 'LEFT', 0, 1100).state;
    state = handleFlipTile(state, 'LEFT', 1, 1200).state;
    state = handleFlipTile(state, 'LEFT', 2, 1300).state;
    state = handleFlipTile(state, 'LEFT', 3, 1400).state;
    state = handleFlipTile(state, 'LEFT', 4, 1500).state;
    const thirdMatch = handleFlipTile(state, 'LEFT', 5, 1600);
    state = thirdMatch.state;

    expect(state.players.LEFT?.capturedPairs).toHaveLength(4);
    expect(state.players.RIGHT?.capturedPairs).toHaveLength(0);
    const pairEffect = thirdMatch.effects.find((e) => e.type === 'PAIR_MATCHED');
    expect(pairEffect?.type === 'PAIR_MATCHED' && pairEffect.stolenFromOpponent).toBe(true);
  });

  it('pausa por desconexión, permite reconectar o declara victoria técnica por abandono', () => {
    let state = setupActiveMatch();

    // Desconexión -> pausa
    state = handlePlayerDisconnect(state, 'LEFT', 2000).state;
    expect(state.phase).toBe('PAUSED_DISCONNECT');

    // Reconexión dentro del plazo -> reanuda
    state = handlePlayerReconnect(state, 'LEFT', 5000).state;
    expect(state.phase).toBe('WAITING_FIRST_FLIP');

    // Nueva desconexión sin regreso -> victoria técnica para RIGHT
    state = handlePlayerDisconnect(state, 'LEFT', 6000).state;
    const forfeit = resolveDisconnectForfeit(state, 37000);
    expect(forfeit.state.phase).toBe('FINISHED');
    expect(forfeit.state.winnerSide).toBe('RIGHT');
    expect(forfeit.state.finishReason).toBe('FORFEIT');
  });
});
