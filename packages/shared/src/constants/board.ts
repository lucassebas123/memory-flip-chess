// ==============================================================================
// CONSTANTES GEOMÉTRICAS Y TEMPORIZADORES OFICIALES DEL TABLERO
// Define las distribuciones exactas por fila para 52 casillas (octogonal 8x8
// recortado) y 54 casillas (hexagonal offset), además de los tiempos de regla.
// ==============================================================================

import type { BoardCoordinate, BoardSize } from '../types/game';

/** Distribución de casillas por fila para cada tamaño oficial de tablero */
export const BOARD_ROW_LAYOUTS: Readonly<Record<BoardSize, readonly number[]>> = {
  // 4 + 6 + 8 + 8 + 8 + 8 + 6 + 4 = 52 casillas (26 pares, simetría octogonal perfecta)
  52: [4, 6, 8, 8, 8, 8, 6, 4],
  // 4 + 6 + 8 + 9 + 9 + 8 + 6 + 4 = 54 casillas (27 pares, grilla hexagonal centrada)
  54: [4, 6, 8, 9, 9, 8, 6, 4]
};

/** Tiempo de exposición autoritativo (ms) tras un fallo para memorización visual */
export const MEMORIZATION_LOCK_MS = 2000;

/** Tiempo límite por turno (ms) en el modo Contrarreloj (BLITZ) */
export const BLITZ_TURN_LIMIT_MS = 5000;

/** Escalera decreciente de tiempos por turno (ms) en el modo Cadena (CHAIN) */
export const CHAIN_TURN_LIMITS_MS = [4000, 3000, 2000] as const;

/** Cantidad de aciertos consecutivos en modo CHAIN necesarios para robar 1 par rival */
export const CHAIN_STEAL_STREAK_INTERVAL = 3;

/** Tiempo de gracia (ms) concedido a un jugador desconectado antes de declarar abandono */
export const DISCONNECT_GRACE_PERIOD_MS = 30000;

/**
 * Genera el mapa geométrico completo de coordenadas para un tamaño de tablero dado.
 * Garantiza que cada casilla conozca su fila, columna centrada y desplazamiento hexagonal.
 */
export function buildBoardCoordinates(boardSize: BoardSize): BoardCoordinate[] {
  const rowCounts = BOARD_ROW_LAYOUTS[boardSize];
  const maxCols = Math.max(...rowCounts);
  const coordinates: BoardCoordinate[] = [];
  let slotId = 0;

  for (let row = 0; row < rowCounts.length; row += 1) {
    const rowLength = rowCounts[row];
    if (rowLength === undefined) continue;

    // Calcula el desplazamiento inicial para centrar la fila dentro del ancho máximo
    const emptySlots = maxCols - rowLength;
    const startCol = Math.floor(emptySlots / 2);
    // Si sobra una cantidad impar de espacios, la fila se desplaza media casilla
    const offsetHalf = emptySlots % 2 !== 0;

    for (let colOffset = 0; colOffset < rowLength; colOffset += 1) {
      coordinates.push({
        slotId,
        row,
        col: startCol + colOffset,
        rowLength,
        offsetHalf
      });
      slotId += 1;
    }
  }

  return coordinates;
}
