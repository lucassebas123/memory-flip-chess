// ==============================================================================
// GENERADOR CRIPTOGRÁFICO DE TABLEROS (FISHER-YATES CON ENTROPÍA SEGURA)
// Crea los 26 o 27 pares a partir del mazo seleccionado y los mezcla sin sesgo
// estadístico utilizando crypto.getRandomValues (estándar Web Crypto).
// ==============================================================================

import { buildBoardCoordinates } from '../constants/board';
import { getDeckById } from '../constants/decks';
import type { BoardSize, InternalTile } from '../types/game';

/**
 * Genera un entero aleatorio uniforme en el rango [0, maxExclusive - 1]
 * usando muestreo por rechazo (rejection sampling) para eliminar sesgo de módulo.
 */
export function getCryptoRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error('maxExclusive must be a positive integer');
  }
  if (maxExclusive === 1) return 0;

  const maxUint32 = 0xffffffff;
  // Límite superior exacto múltiplo de maxExclusive para evitar sesgo en el residuo
  const unbiasedLimit = maxUint32 - ((maxUint32 + 1) % maxExclusive);
  const buffer = new Uint32Array(1);

  while (true) {
    globalThis.crypto.getRandomValues(buffer);
    const value = buffer[0];
    if (value !== undefined && value <= unbiasedLimit) {
      return value % maxExclusive;
    }
  }
}

/**
 * Aplica el algoritmo Fisher-Yates (Knuth Shuffle) sobre una copia del arreglo
 * utilizando una fuente de aleatoriedad criptográficamente segura.
 */
export function secureFisherYatesShuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = getCryptoRandomInt(i + 1);
    const current = result[i];
    const target = result[j];
    if (current !== undefined && target !== undefined) {
      result[i] = target;
      result[j] = current;
    }
  }
  return result;
}

/**
 * Construye un tablero interno listo para iniciar una partida.
 * Selecciona 26 o 27 frutas únicas del mazo, duplica cada una para formar pares,
 * mezcla criptográficamente y asigna las coordenadas octogonales/hexagonales.
 */
export function generateBoardTiles(boardSize: BoardSize, deckId: string): InternalTile[] {
  const pairCount = boardSize / 2;
  const deck = getDeckById(deckId);

  if (deck.items.length < pairCount) {
    throw new Error(`Deck "${deck.id}" does not have enough unique items for board size ${boardSize}`);
  }

  // Mezclamos primero el catálogo para que en tableros de 52 (26 pares) la fruta sobrante varíe
  const shuffledCatalog = secureFisherYatesShuffle(deck.items);
  const selectedItems = shuffledCatalog.slice(0, pairCount);

  // Duplicamos cada código de ítem para crear exactamente pairCount pares
  const pairedCodes: string[] = [];
  for (const item of selectedItems) {
    pairedCodes.push(item.itemCode, item.itemCode);
  }

  // Mezclamos definitivamente las 52 o 54 posiciones del tablero
  const shuffledCodes = secureFisherYatesShuffle(pairedCodes);
  const coordinates = buildBoardCoordinates(boardSize);

  return coordinates.map((coord, index) => {
    const itemCode = shuffledCodes[index];
    if (itemCode === undefined) {
      throw new Error(`Missing item code at board slot ${index}`);
    }
    return {
      ...coord,
      itemCode,
      status: 'HIDDEN',
      capturedBy: null
    };
  });
}
