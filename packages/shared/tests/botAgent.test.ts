// ==============================================================================
// PRUEBAS UNITARIAS: AGENTE DE IA (MEMORIA LIMITADA Y SIN TRAMPAS)
// ==============================================================================

import { describe, expect, it } from 'vitest';
import { BotMemoryAgent, buildBoardCoordinates } from '../src/index';
import type { PublicTile } from '../src/index';

/** Crea un tablero público sanitizado (todas las fichas HIDDEN con itemCode: null) */
function makeHiddenPublicBoard(): PublicTile[] {
  return buildBoardCoordinates(52).map((coord) => ({
    ...coord,
    itemCode: null,
    status: 'HIDDEN',
    capturedBy: null
  }));
}

describe('BotMemoryAgent', () => {
  it('recuerda y acierta un par visto previamente en dificultad HARD', () => {
    // Fuente determinista en 0.1 (siempre menor que retentionProbability 0.95)
    const bot = new BotMemoryAgent('HARD', () => 0.1);
    const board = makeHiddenPublicBoard();

    // El Bot observa públicamente que la casilla 5 y la 19 son 'strawberry'
    bot.observeReveal(5, 'strawberry', 1);
    bot.observeReveal(19, 'strawberry', 2);

    const firstChoice = bot.chooseFirstTile(board, 3);
    expect(firstChoice === 5 || firstChoice === 19).toBe(true);

    // Tras levantar una de ellas, debe seleccionar su pareja exacta
    const secondChoice = bot.chooseSecondTile(board, firstChoice ?? 5, 'strawberry', 3);
    expect(secondChoice).toBe(firstChoice === 5 ? 19 : 5);
  });

  it('olvida recuerdos antiguos y respeta la capacidad máxima en dificultad EASY', () => {
    // Fuente en 0.1 para asegurar registro inicial en EASY (probabilidad 0.45)
    const bot = new BotMemoryAgent('EASY', () => 0.1);

    // Registrar 6 fichas cuando la capacidad máxima de EASY es 4
    for (let i = 0; i < 6; i += 1) {
      bot.observeReveal(i, `fruit_${i}`, 1);
    }
    expect(bot.getMemorySize()).toBe(4);

    // Avanzar más de 3 turnos debe purgar toda la memoria en EASY
    bot.pruneOldMemories(6);
    expect(bot.getMemorySize()).toBe(0);
  });

  it('elimina de su memoria las fichas que ya fueron capturadas', () => {
    const bot = new BotMemoryAgent('HARD', () => 0.1);
    bot.observeReveal(10, 'mango', 1);
    bot.observeReveal(20, 'mango', 1);
    expect(bot.getMemorySize()).toBe(2);

    bot.observeCapture([10, 20]);
    expect(bot.getMemorySize()).toBe(0);
  });
});
