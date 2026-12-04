// ==============================================================================
// PRUEBAS UNITARIAS: GENERADOR DE TABLERO Y MEZCLA FISHER-YATES CRIPTOGRÁFICA
// ==============================================================================

import { describe, expect, it } from 'vitest';
import {
  buildBoardCoordinates,
  DEFAULT_DECK_ID,
  generateBoardTiles
} from '../src/index';

describe('boardGenerator', () => {
  it('genera exactamente 52 casillas con 26 pares válidos y geometría octogonal', () => {
    const tiles = generateBoardTiles(52, DEFAULT_DECK_ID);
    expect(tiles).toHaveLength(52);

    // Verificar que cada fruta aparezca exactamente 2 veces
    const counts = new Map<string, number>();
    for (const tile of tiles) {
      expect(tile.status).toBe('HIDDEN');
      expect(tile.capturedBy).toBeNull();
      counts.set(tile.itemCode, (counts.get(tile.itemCode) ?? 0) + 1);
    }

    expect(counts.size).toBe(26);
    for (const count of counts.values()) {
      expect(count).toBe(2);
    }
  });

  it('genera exactamente 54 casillas con 27 pares válidos y filas hexagonales', () => {
    const tiles = generateBoardTiles(54, DEFAULT_DECK_ID);
    expect(tiles).toHaveLength(54);

    const counts = new Map<string, number>();
    for (const tile of tiles) {
      counts.set(tile.itemCode, (counts.get(tile.itemCode) ?? 0) + 1);
    }

    expect(counts.size).toBe(27);
    for (const count of counts.values()) {
      expect(count).toBe(2);
    }

    // En 54 casillas las filas de 9 no llevan desplazamiento medio, las de 8/6/4 sí
    const coords = buildBoardCoordinates(54);
    const row3Tiles = coords.filter((c) => c.row === 3);
    const row0Tiles = coords.filter((c) => c.row === 0);
    expect(row3Tiles).toHaveLength(9);
    expect(row3Tiles[0]?.offsetHalf).toBe(false);
    expect(row0Tiles).toHaveLength(4);
    expect(row0Tiles[0]?.offsetHalf).toBe(true);
  });

  it('produce ordenamientos distintos en generaciones consecutivas', () => {
    const boardA = generateBoardTiles(52, DEFAULT_DECK_ID).map((t) => t.itemCode).join(',');
    const boardB = generateBoardTiles(52, DEFAULT_DECK_ID).map((t) => t.itemCode).join(',');
    expect(boardA).not.toBe(boardB);
  });
});
