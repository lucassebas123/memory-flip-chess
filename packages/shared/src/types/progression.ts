// ==============================================================================
// TIPOS DEL SISTEMA DE PROGRESIÓN, NIVELES, RESETS Y RANKINGS
// Modela la separación estricta entre XP (progresión permanente) y RP (ligas
// diaria y semanal), así como las configuraciones estéticas de cada Reset.
// ==============================================================================

/** Variantes estructurales del marco según el rango de nivel (1..100) */
export type LevelFrameVariant =
  | 'simple'
  | 'notched'
  | 'geometric'
  | 'metallic'
  | 'crowned';

/** Claves internas de los 5 rangos de nivel dentro de cada ciclo de 1 a 100 */
export type LevelTierId =
  | 'beginner'
  | 'advanced'
  | 'tactician'
  | 'master'
  | 'grandmaster';

/** Claves internas de los 11 niveles visuales de Reset (0 hasta 10+) */
export type ResetTierId =
  | 'aspirant'
  | 'elite_1'
  | 'elite_2'
  | 'elite_3'
  | 'platinum'
  | 'emerald'
  | 'sapphire'
  | 'ruby'
  | 'amethyst'
  | 'obsidian'
  | 'mythic';

/** Períodos competitivos oficiales (únicamente Diario y Semanal) */
export type LeaderboardPeriodType = 'DAILY' | 'WEEKLY';

/** Insignias temporales otorgadas por liderar los rankings */
export type LeaderboardBadgeId = 'DAILY_CHAMP' | 'WEEKLY_KING' | 'WEEKLY_RUNNER_UP';

/** Configuración estética y de efectos para un tier de Reset */
export interface ResetTierConfig {
  /** Número mínimo de resets requerido para este tier (0..10) */
  reset: number;
  /** Identificador interno en inglés */
  id: ResetTierId;
  /** Clave i18n del nombre oficial (ej. 'ranks.reset.elite_1.name') */
  nameI18nKey: string;
  /** Clave i18n de la descripción del efecto visual desbloqueado */
  effectI18nKey: string;
  /** Color principal en formato hexadecimal */
  primaryHex: string;
  /** Clases Tailwind para la insignia numérica [ N ] */
  badgeClasses: string;
  /** Clases Tailwind para la placa del jugador */
  plateClasses: string;
  /** Clases Tailwind para el color de texto del nombre */
  nameTextClasses: string;
  /** Identificador del efecto visual de ventosa/partículas en tablero */
  suctionEffectId: string;
}

/** Configuración de un rango interno de nivel (bloques de 20 niveles) */
export interface LevelTierConfig {
  /** Identificador interno del bloque */
  id: LevelTierId;
  /** Nivel mínimo inclusivo */
  minLevel: number;
  /** Nivel máximo inclusivo */
  maxLevel: number;
  /** Clave i18n del título (ej. 'ranks.level.tactician.title') */
  titleI18nKey: string;
  /** Clave i18n de la mejora visual del marco */
  perkI18nKey: string;
  /** Variante de diseño aplicada al marco y barra de experiencia */
  frameVariant: LevelFrameVariant;
}

/** Resultado resuelto para renderizar la placa completa de un jugador */
export interface PlayerPresentation {
  /** Nombre del jugador */
  username: string;
  /** Cantidad total de resets acumulados */
  resetCount: number;
  /** Nivel actual normalizado entre 1 y 100 */
  level: number;
  /** Etiqueta formateada del reset (ej. '[ 3 ]') o null si resetCount === 0 */
  resetTag: string | null;
  /** Configuración visual del tier de Reset correspondiente */
  resetTier: ResetTierConfig;
  /** Configuración visual del tier de Nivel correspondiente */
  levelTier: LevelTierConfig;
  /** Estrellas adicionales mostradas cada 10 resets a partir del Reset 10 */
  mythicStars: number;
  /** Indica si el jugador alcanzó el tope (Nivel 100) y puede ejecutar Reset */
  canTriggerReset: boolean;
}

/** Resultado de una recompensa por posición al cerrar un período de ranking */
export interface PeriodRewardRule {
  /** Posición mínima inclusiva del rango premiado */
  minRank: number;
  /** Posición máxima inclusiva del rango premiado */
  maxRank: number;
  /** Experiencia directa acreditada al cierre del período */
  xpBonus: number;
  /** Multiplicador de XP activado (1.00 si no otorga potenciador) */
  boostMultiplier: number;
  /** Duración en horas del multiplicador de XP (ej. 48 hs para #1 Semanal) */
  boostHours: number;
  /** Insignia temporal otorgada junto al nombre */
  badgeId: LeaderboardBadgeId | null;
  /** Duración en horas de la insignia temporal */
  badgeHours: number;
}

/** Datos de entrada para calcular XP y RP al finalizar una partida */
export interface MatchRewardInput {
  /** Resultado obtenido por el jugador */
  outcome: 'WIN' | 'DRAW' | 'LOSS';
  /** Cantidad de pares capturados durante la partida */
  pairsCaptured: number;
  /** Racha máxima de combos alcanzada en la partida */
  maxComboStreak: number;
  /** Indica si fue una partida online (true) o contra Bot (false) */
  isOnlineMatch: boolean;
  /** Cantidad de victorias consecutivas previas del jugador (para bono de racha RP) */
  consecutiveWinsAfterMatch: number;
  /** Multiplicador de XP activo en el perfil (ej. 2.0 si es Rey de la Semana) */
  activeXpBoostMultiplier: number;
  /** Indica si el potenciador de XP sigue vigente en este instante */
  isXpBoostActive: boolean;
}

/** Desglose exacto de recompensas obtenidas tras una partida */
export interface MatchRewardBreakdown {
  /** XP base ganada antes del multiplicador */
  baseXp: number;
  /** Multiplicador aplicado efectivamente (1.0, 1.5 o 2.0) */
  appliedXpMultiplier: number;
  /** XP final acreditada (baseXp * appliedXpMultiplier) */
  finalXp: number;
  /** Puntos de Ranking (RP) obtenidos (siempre 0 contra Bot y nunca multiplicados) */
  rankingPoints: number;
}

/** Resultado de aplicar XP al progreso actual de nivel de un jugador */
export interface LevelProgressResult {
  /** Nivel resultante tras sumar la experiencia (tope estricto en 100) */
  newLevel: number;
  /** Experiencia acumulada dentro del nivel resultante */
  newCurrentXp: number;
  /** Experiencia necesaria para completar el nivel resultante */
  xpRequiredForNextLevel: number;
  /** Cantidad de niveles subidos en esta operación */
  levelsGained: number;
  /** Indica si el jugador llegó al Nivel 100 y habilitó el botón de Reset */
  canTriggerReset: boolean;
}
