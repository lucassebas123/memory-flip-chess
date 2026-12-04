// ==============================================================================
// AGENTE DE IA CON MEMORIA LIMITADA Y DECAIMIENTO (SIN TRAMPAS)
// El Bot jamás inspecciona el tablero oculto: únicamente memoriza fichas
// reveladas públicamente en el tablero con capacidad y retención configurables.
// ==============================================================================

import type { BotDifficulty, PublicTile } from '../types/game';
import { getCryptoRandomInt } from './boardGenerator';

/** Parámetros cognitivos simulados para cada nivel de dificultad */
interface BotMemoryProfile {
  /** Cantidad máxima de fichas distintas que el Bot recuerda simultáneamente */
  maxCapacity: number;
  /** Probabilidad (0..1) de registrar una ficha al verla voltearse */
  retentionProbability: number;
  /** Cantidad máxima de turnos que persiste un recuerdo (null = permanente) */
  maxMemoryAgeTurns: number | null;
  /** Rango de retardo humano simulado en milisegundos [min, max] */
  thinkDelayRangeMs: readonly [number, number];
}

/** Entrada individual almacenada en la memoria de trabajo del Bot */
interface MemoryEntry {
  slotId: number;
  itemCode: string;
  turnSeen: number;
}

const BOT_PROFILES: Readonly<Record<BotDifficulty, BotMemoryProfile>> = {
  EASY: {
    maxCapacity: 4,
    retentionProbability: 0.45,
    maxMemoryAgeTurns: 3,
    thinkDelayRangeMs: [800, 1400]
  },
  MEDIUM: {
    maxCapacity: 10,
    retentionProbability: 0.75,
    maxMemoryAgeTurns: 6,
    thinkDelayRangeMs: [650, 1100]
  },
  HARD: {
    maxCapacity: 22,
    retentionProbability: 0.95,
    maxMemoryAgeTurns: null,
    thinkDelayRangeMs: [500, 900]
  }
};

export class BotMemoryAgent {
  private readonly difficulty: BotDifficulty;
  private readonly profile: BotMemoryProfile;
  private readonly memory = new Map<number, MemoryEntry>();
  private readonly randomSource: () => number;

  /**
   * @param difficulty Nivel cognitivo de la IA (EASY, MEDIUM o HARD)
   * @param randomSource Función aleatoria opcional [0, 1) para pruebas deterministas
   */
  constructor(difficulty: BotDifficulty, randomSource?: () => number) {
    this.difficulty = difficulty;
    this.profile = BOT_PROFILES[difficulty];
    this.randomSource = randomSource ?? (() => getCryptoRandomInt(10_000) / 10_000);
  }

  /** Devuelve el nivel de dificultad activo del Bot */
  public getDifficulty(): BotDifficulty {
    return this.difficulty;
  }

  /** Calcula un tiempo de espera humano (ms) antes de ejecutar el siguiente clic */
  public getSimulatedThinkDelayMs(): number {
    const [minMs, maxMs] = this.profile.thinkDelayRangeMs;
    const span = maxMs - minMs;
    return minMs + Math.floor(this.randomSource() * (span + 1));
  }

  /** Registra en la memoria del Bot una ficha que acaba de ser revelada públicamente */
  public observeReveal(slotId: number, itemCode: string, currentTurn: number): void {
    this.pruneOldMemories(currentTurn);

    // Según la probabilidad de retención, el Bot puede ignorar o recordar la ficha vista
    if (this.randomSource() > this.profile.retentionProbability) {
      return;
    }

    // Actualizamos el recuerdo (reinsertando para mantener orden LRU por antigüedad)
    this.memory.delete(slotId);
    this.memory.set(slotId, { slotId, itemCode, turnSeen: currentTurn });

    // Si excede su capacidad cognitiva, olvida el recuerdo más antiguo
    while (this.memory.size > this.profile.maxCapacity) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey === undefined) break;
      this.memory.delete(oldestKey);
    }
  }

  /** Elimina de la memoria del Bot las fichas que ya fueron capturadas y salieron del tablero */
  public observeCapture(slotIds: readonly number[]): void {
    for (const slotId of slotIds) {
      this.memory.delete(slotId);
    }
  }

  /** Purga recuerdos vencidos según la antigüedad en turnos permitida por la dificultad */
  public pruneOldMemories(currentTurn: number): void {
    const maxAge = this.profile.maxMemoryAgeTurns;
    if (maxAge === null) return;

    for (const [slotId, entry] of this.memory.entries()) {
      if (currentTurn - entry.turnSeen > maxAge) {
        this.memory.delete(slotId);
      }
    }
  }

  /** Devuelve la cantidad de fichas actualmente retenidas en memoria (útil para auditoría/tests) */
  public getMemorySize(): number {
    return this.memory.size;
  }

  /**
   * Decide qué casilla HIDDEN voltear como PRIMERA jugada del turno.
   * Prioridad 1: Si conoce un par completo oculto en memoria, elige la primera ficha del par.
   * Prioridad 2: Exploración óptima -> elige una casilla HIDDEN que nunca haya visto.
   * Prioridad 3: Cualquier casilla HIDDEN disponible.
   */
  public chooseFirstTile(publicTiles: readonly PublicTile[], currentTurn: number): number | null {
    this.pruneOldMemories(currentTurn);

    const hiddenSlots = new Set<number>();
    for (const tile of publicTiles) {
      if (tile.status === 'HIDDEN') {
        hiddenSlots.add(tile.slotId);
      }
    }
    if (hiddenSlots.size === 0) return null;

    // 1. Buscar un par completo conocido en la memoria
    const seenByItem = new Map<string, number>();
    for (const entry of this.memory.values()) {
      if (!hiddenSlots.has(entry.slotId)) continue;
      const matchingSlot = seenByItem.get(entry.itemCode);
      if (matchingSlot !== undefined && matchingSlot !== entry.slotId) {
        return matchingSlot;
      }
      seenByItem.set(entry.itemCode, entry.slotId);
    }

    // 2. Explorar casillas ocultas que no estén en memoria
    const unseenHidden: number[] = [];
    for (const slotId of hiddenSlots) {
      if (!this.memory.has(slotId)) {
        unseenHidden.push(slotId);
      }
    }

    const candidates = unseenHidden.length > 0 ? unseenHidden : Array.from(hiddenSlots);
    const chosenIndex = Math.floor(this.randomSource() * candidates.length);
    return candidates[chosenIndex] ?? candidates[0] ?? null;
  }

  /**
   * Decide qué casilla HIDDEN voltear como SEGUNDA jugada tras ver la fruta de la primera.
   * Prioridad 1: Si recuerda la ubicación exacta de la pareja, la selecciona.
   * Prioridad 2: Explora una casilla desconocida para maximizar información.
   */
  public chooseSecondTile(
    publicTiles: readonly PublicTile[],
    firstSlotId: number,
    firstItemCode: string,
    currentTurn: number
  ): number | null {
    this.pruneOldMemories(currentTurn);

    const hiddenSlots = new Set<number>();
    for (const tile of publicTiles) {
      if (tile.status === 'HIDDEN' && tile.slotId !== firstSlotId) {
        hiddenSlots.add(tile.slotId);
      }
    }
    if (hiddenSlots.size === 0) return null;

    // 1. Buscar si la pareja exacta de firstItemCode figura en memoria
    for (const entry of this.memory.values()) {
      if (
        entry.slotId !== firstSlotId &&
        entry.itemCode === firstItemCode &&
        hiddenSlots.has(entry.slotId)
      ) {
        return entry.slotId;
      }
    }

    // 2. Si no conoce la pareja, elige una casilla inexplorada distinta de la primera
    const unseenHidden: number[] = [];
    for (const slotId of hiddenSlots) {
      if (!this.memory.has(slotId)) {
        unseenHidden.push(slotId);
      }
    }

    const candidates = unseenHidden.length > 0 ? unseenHidden : Array.from(hiddenSlots);
    const chosenIndex = Math.floor(this.randomSource() * candidates.length);
    return candidates[chosenIndex] ?? candidates[0] ?? null;
  }
}
