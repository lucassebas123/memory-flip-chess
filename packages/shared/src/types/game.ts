// ==============================================================================
// TIPOS PRINCIPALES DEL MOTOR DE JUEGO
// Define las estructuras de datos autoritativas compartidas entre el servidor
// PartyKit, el motor local (contra Bot o 1v1 local) y el cliente SvelteKit.
// ==============================================================================

/** Modos de juego soportados por la plataforma */
export type GameMode = 'CLASSIC' | 'BLITZ' | 'CHAIN' | 'BOT';

/** Tamaños oficiales de tablero octogonal/hexagonal (26 o 27 pares) */
export type BoardSize = 52 | 54;

/** Lado asignado a cada jugador en el tablero (determina su ranura de puntos) */
export type PlayerSide = 'LEFT' | 'RIGHT';

/** Niveles de memoria simulada para el oponente controlado por IA */
export type BotDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

/** Estado visual y lógico de cada casilla del tablero */
export type TileStatus = 'HIDDEN' | 'REVEALED_TEMP' | 'CAPTURED';

/** Fases posibles dentro de la máquina de estados finita (FSM) de la sala */
export type GamePhase =
  | 'LOBBY'
  | 'WAITING_FIRST_FLIP'
  | 'WAITING_SECOND_FLIP'
  | 'LOCKED_MEMORIZATION'
  | 'PAUSED_DISCONNECT'
  | 'FINISHED';

/** Motivo exacto por el cual concluyó una partida */
export type MatchFinishReason = 'ALL_PAIRS_CAPTURED' | 'FORFEIT' | 'ABORTED';

/** Coordenada geométrica de una casilla dentro de la matriz octogonal/hexagonal */
export interface BoardCoordinate {
  /** Índice secuencial único de la casilla (0..51 o 0..53) */
  slotId: number;
  /** Fila lógica de arriba hacia abajo (0..7) */
  row: number;
  /** Columna lógica de izquierda a derecha dentro de la fila */
  col: number;
  /** Cantidad total de casillas que tiene esta fila específica */
  rowLength: number;
  /** Indica si la fila lleva desplazamiento de media casilla para encaje hexagonal */
  offsetHalf: boolean;
}

/** Representación interna de una ficha (exclusiva del servidor o motor local) */
export interface InternalTile extends BoardCoordinate {
  /** Identificador real de la fruta/ítem asignado por Fisher-Yates */
  itemCode: string;
  /** Estado actual de la ficha dentro de la partida */
  status: TileStatus;
  /** Lado del jugador que capturó la ficha, o null si aún sigue en tablero */
  capturedBy: PlayerSide | null;
}

/**
 * Representación sanitizada de una ficha enviada al cliente (Política Zero-Leak).
 * Cuando status === 'HIDDEN', itemCode SIEMPRE viaja como null.
 */
export interface PublicTile extends BoardCoordinate {
  /** Código del ítem únicamente si la ficha está revelada o capturada; null si oculta */
  itemCode: string | null;
  /** Estado actual de la ficha */
  status: TileStatus;
  /** Lado del jugador que la capturó */
  capturedBy: PlayerSide | null;
}

/** Información de un participante sentado en uno de los lados del tablero */
export interface PlayerSlot {
  /** UUID del usuario en Supabase Auth, o null si el asiento lo ocupa un Bot */
  userId: string | null;
  /** Nombre visible del jugador en la sala */
  username: string;
  /** Lado asignado (LEFT o RIGHT) */
  side: PlayerSide;
  /** Indica si este asiento corresponde a una IA */
  isBot: boolean;
  /** Dificultad de la IA si isBot === true */
  botDifficulty: BotDifficulty | null;
  /** Indica si el jugador confirmó estar listo en el lobby */
  isReady: boolean;
  /** Estado actual de la conexión WebSocket del jugador */
  isConnected: boolean;
  /** Nivel actual del jugador (1..100) para renderizar su placa */
  level: number;
  /** Cantidad de resets de prestigio acumulados (0..N) */
  resetCount: number;
  /** Insignia activa por ranking (ej. DAILY_CHAMP o WEEKLY_KING) */
  activeBadge: string | null;
  /** Lista ordenada de códigos de fruta capturados (alimenta la ranura lateral) */
  capturedPairs: string[];
  /** Cantidad de turnos ejecutados en esta partida */
  turnsTaken: number;
  /** Racha actual de pares acertados de manera consecutiva */
  currentCombo: number;
  /** Racha máxima de pares consecutivos alcanzada en la partida */
  maxCombo: number;
  /** Tiempo acumulado de decisión en milisegundos (criterio de desempate en torneos) */
  totalMoveTimeMs: number;
}

/** Estado completo interno de la sala (fuente única de verdad en el servidor) */
export interface InternalGameState {
  /** Identificador o código corto único de la sala */
  roomId: string;
  /** Modo de juego seleccionado */
  mode: GameMode;
  /** Tamaño del tablero (52 o 54 casillas) */
  boardSize: BoardSize;
  /** Identificador del mazo temático activo (ej. 'fruits_classic') */
  deckId: string;
  /** Fase actual de la máquina de estados */
  phase: GamePhase;
  /** Jugadores sentados en cada costado */
  players: Record<PlayerSide, PlayerSlot | null>;
  /** Lado al que corresponde el turno actual */
  activeSide: PlayerSide;
  /** Arreglo completo de fichas con sus códigos reales (NUNCA enviar sin sanitizar) */
  tiles: InternalTile[];
  /** Índices slotId seleccionados en el turno en curso (máximo 2) */
  selectedSlotIds: number[];
  /** Número de turno global (incrementa en cada evaluación de par) */
  turnNumber: number;
  /** Cantidad total de pares que componen el tablero (26 o 27) */
  totalPairs: number;
  /** Ganador de la partida si finalizó sin empate */
  winnerSide: PlayerSide | null;
  /** Bandera que indica empate exacto (posible en tablero de 52: 13 vs 13) */
  isDraw: boolean;
  /** Motivo de finalización si phase === 'FINISHED' */
  finishReason: MatchFinishReason | null;
  /** Marca de tiempo (ms) en la que culmina el bloqueo de memorización tras un fallo */
  memorizationUnlockAt: number | null;
  /** Marca de tiempo (ms) límite del turno actual en modos BLITZ o CHAIN */
  turnDeadlineAt: number | null;
  /** Marca de tiempo (ms) en que inició el turno actual para métricas de velocidad */
  turnStartedAt: number | null;
  /** Lado actualmente desconectado durante una pausa por desconexión */
  disconnectedSide: PlayerSide | null;
  /** Marca de tiempo (ms) límite antes de declarar victoria técnica por abandono */
  disconnectDeadlineAt: number | null;
  /** Fase anterior guardada antes de pausar por desconexión para reanudar sin pérdida */
  phaseBeforePause: GamePhase | null;
  /** Contador de aciertos consecutivos dentro de la cadena actual (Modo CHAIN) */
  chainStep: number;
  /** Marca de tiempo (ms) de inicio efectivo de la partida */
  startedAt: number | null;
  /** Marca de tiempo (ms) de finalización efectiva de la partida */
  endedAt: number | null;
}

/** Estado sanitizado seguro para transmitir por WebSocket a los navegadores */
export interface PublicGameState extends Omit<InternalGameState, 'tiles'> {
  /** Tablero con las fichas ocultas enmascaradas (itemCode: null) */
  tiles: PublicTile[];
}

/** Definición de un ítem visual perteneciente a un mazo temático */
export interface DeckItemDefinition {
  /** Código interno único en inglés (ej. 'strawberry') */
  itemCode: string;
  /** Clave de traducción para el sistema i18n (ej. 'deck.fruits.strawberry') */
  i18nKey: string;
  /** Ruta relativa del vector SVG optimizado */
  svgAssetPath: string;
  /** Color hexadecimal usado para partículas y destellos al acertar este par */
  accentColor: string;
}

/** Definición de un mazo completo de fichas */
export interface DeckDefinition {
  /** Identificador único del mazo */
  id: string;
  /** Clave de traducción del nombre del mazo */
  nameI18nKey: string;
  /** Clave de traducción de la descripción */
  descriptionI18nKey: string;
  /** Lista completa de ítems disponibles (mínimo 27 para soportar tableros de 54) */
  items: readonly DeckItemDefinition[];
}
