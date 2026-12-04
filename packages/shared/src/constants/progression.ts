// ==============================================================================
// CONFIGURACIÓN DE PROGRESIÓN: NIVELES (1..100), RESETS (0..10+) Y PREMIOS
// Fuente única de verdad utilizada por la vista /ranks, las placas en partida,
// el servidor de recompensas y el catálogo de premios Diario/Semanal.
// ==============================================================================

import type {
  LevelTierConfig,
  PeriodRewardRule,
  ResetTierConfig
} from '../types/progression';

/** Nivel mínimo de cualquier jugador */
export const MIN_PLAYER_LEVEL = 1;

/** Nivel máximo antes de habilitar la ceremonia de Reset (Prestigio) */
export const MAX_PLAYER_LEVEL = 100;

/** Constantes de la curva lineal de XP: 100 + (nivel - 1) * 15 */
export const XP_CURVE_BASE = 100;
export const XP_CURVE_STEP = 15;

/** Recompensas base de XP y RP por partida */
export const MATCH_REWARD_CONSTANTS = {
  XP_WIN: 150,
  XP_DRAW: 80,
  XP_LOSS: 40,
  XP_PER_CAPTURED_PAIR: 5,
  XP_COMBO_BONUS_THRESHOLD: 3,
  XP_COMBO_BONUS: 25,
  /** Factor de reducción de XP al jugar contra Bot (50%) */
  BOT_XP_MULTIPLIER: 0.5,
  /** Puntos de Ranking (RP) únicamente para partidas online */
  RP_WIN: 30,
  RP_WIN_STREAK_BONUS: 5,
  RP_DRAW: 12,
  RP_LOSS: 5
} as const;

/** Cantidad mínima de partidas online en el período para cobrar premio de ranking */
export const MIN_MATCHES_FOR_LEADERBOARD_REWARD = 3;

/** Reglas oficiales de premios al cerrar el Ranking Diario (00:00 UTC-3) */
export const DAILY_LEADERBOARD_REWARDS: readonly PeriodRewardRule[] = [
  { minRank: 1, maxRank: 1, xpBonus: 500, boostMultiplier: 1.0, boostHours: 0, badgeId: 'DAILY_CHAMP', badgeHours: 24 },
  { minRank: 2, maxRank: 2, xpBonus: 300, boostMultiplier: 1.0, boostHours: 0, badgeId: null, badgeHours: 0 },
  { minRank: 3, maxRank: 3, xpBonus: 200, boostMultiplier: 1.0, boostHours: 0, badgeId: null, badgeHours: 0 },
  { minRank: 4, maxRank: 10, xpBonus: 100, boostMultiplier: 1.0, boostHours: 0, badgeId: null, badgeHours: 0 }
];

/** Reglas oficiales de premios al cerrar el Ranking Semanal (Lunes 00:00 UTC-3) */
export const WEEKLY_LEADERBOARD_REWARDS: readonly PeriodRewardRule[] = [
  // #1 Semanal: Bono x2.0 XP por 48 horas + 1000 XP base + Corona por 7 días
  { minRank: 1, maxRank: 1, xpBonus: 1000, boostMultiplier: 2.0, boostHours: 48, badgeId: 'WEEKLY_KING', badgeHours: 168 },
  // #2 Semanal: Bono x1.5 XP por 24 horas + 600 XP base + Insignia por 7 días
  { minRank: 2, maxRank: 2, xpBonus: 600, boostMultiplier: 1.5, boostHours: 24, badgeId: 'WEEKLY_RUNNER_UP', badgeHours: 168 },
  // #3 Semanal: 500 XP directos
  { minRank: 3, maxRank: 3, xpBonus: 500, boostMultiplier: 1.0, boostHours: 0, badgeId: null, badgeHours: 0 }
];

/** Los 5 rangos de nivel dentro de cada ciclo del 1 al 100 */
export const LEVEL_TIERS: readonly LevelTierConfig[] = [
  {
    id: 'beginner',
    minLevel: 1,
    maxLevel: 20,
    titleI18nKey: 'ranks.level.beginner.title',
    perkI18nKey: 'ranks.level.beginner.perk',
    frameVariant: 'simple'
  },
  {
    id: 'advanced',
    minLevel: 21,
    maxLevel: 40,
    titleI18nKey: 'ranks.level.advanced.title',
    perkI18nKey: 'ranks.level.advanced.perk',
    frameVariant: 'notched'
  },
  {
    id: 'tactician',
    minLevel: 41,
    maxLevel: 60,
    titleI18nKey: 'ranks.level.tactician.title',
    perkI18nKey: 'ranks.level.tactician.perk',
    frameVariant: 'geometric'
  },
  {
    id: 'master',
    minLevel: 61,
    maxLevel: 80,
    titleI18nKey: 'ranks.level.master.title',
    perkI18nKey: 'ranks.level.master.perk',
    frameVariant: 'metallic'
  },
  {
    id: 'grandmaster',
    minLevel: 81,
    maxLevel: 100,
    titleI18nKey: 'ranks.level.grandmaster.title',
    perkI18nKey: 'ranks.level.grandmaster.perk',
    frameVariant: 'crowned'
  }
];

/** Catálogo oficial de los 11 niveles visuales de Reset (0 = Aspirante hasta 10+ = Mítico) */
export const RESET_TIERS: readonly ResetTierConfig[] = [
  {
    reset: 0,
    id: 'aspirant',
    nameI18nKey: 'ranks.reset.aspirant.name',
    effectI18nKey: 'ranks.reset.aspirant.effect',
    primaryHex: '#94A3B8',
    badgeClasses: 'bg-slate-800 text-slate-300 border-slate-600',
    plateClasses: 'border-slate-700/80 bg-slate-900/90',
    nameTextClasses: 'text-slate-100',
    suctionEffectId: 'fx-base'
  },
  {
    reset: 1,
    id: 'elite_1',
    nameI18nKey: 'ranks.reset.elite_1.name',
    effectI18nKey: 'ranks.reset.elite_1.effect',
    primaryHex: '#D97706',
    badgeClasses: 'bg-amber-950 text-amber-400 border-amber-500',
    plateClasses: 'border-amber-600/80 bg-gradient-to-r from-slate-900 to-amber-950/40',
    nameTextClasses: 'text-amber-200',
    suctionEffectId: 'fx-bronze-rim'
  },
  {
    reset: 2,
    id: 'elite_2',
    nameI18nKey: 'ranks.reset.elite_2.name',
    effectI18nKey: 'ranks.reset.elite_2.effect',
    primaryHex: '#E2E8F0',
    badgeClasses: 'bg-slate-200 text-slate-900 border-white',
    plateClasses: 'border-slate-300/80 bg-gradient-to-r from-slate-900 to-slate-800',
    nameTextClasses: 'text-white',
    suctionEffectId: 'fx-silver-trail'
  },
  {
    reset: 3,
    id: 'elite_3',
    nameI18nKey: 'ranks.reset.elite_3.name',
    effectI18nKey: 'ranks.reset.elite_3.effect',
    primaryHex: '#FACC15',
    badgeClasses: 'bg-yellow-500/20 text-yellow-300 border-yellow-400',
    plateClasses: 'border-yellow-400/90 bg-gradient-to-r from-slate-900 to-yellow-950/40 shadow-yellow-500/10',
    nameTextClasses: 'text-yellow-200',
    suctionEffectId: 'fx-gold-sparks'
  },
  {
    reset: 4,
    id: 'platinum',
    nameI18nKey: 'ranks.reset.platinum.name',
    effectI18nKey: 'ranks.reset.platinum.effect',
    primaryHex: '#2DD4BF',
    badgeClasses: 'bg-teal-950 text-teal-300 border-teal-400',
    plateClasses: 'border-teal-400/90 bg-gradient-to-r from-slate-900 to-teal-950/50',
    nameTextClasses: 'text-teal-200',
    suctionEffectId: 'fx-platinum-halo'
  },
  {
    reset: 5,
    id: 'emerald',
    nameI18nKey: 'ranks.reset.emerald.name',
    effectI18nKey: 'ranks.reset.emerald.effect',
    primaryHex: '#10B981',
    badgeClasses: 'bg-emerald-950 text-emerald-300 border-emerald-400',
    plateClasses: 'border-emerald-400/90 bg-gradient-to-r from-slate-900 to-emerald-950/50',
    nameTextClasses: 'text-emerald-200',
    suctionEffectId: 'fx-emerald-wave'
  },
  {
    reset: 6,
    id: 'sapphire',
    nameI18nKey: 'ranks.reset.sapphire.name',
    effectI18nKey: 'ranks.reset.sapphire.effect',
    primaryHex: '#3B82F6',
    badgeClasses: 'bg-blue-950 text-blue-300 border-blue-400',
    plateClasses: 'border-blue-400/90 bg-gradient-to-r from-slate-900 to-blue-950/50',
    nameTextClasses: 'text-blue-200',
    suctionEffectId: 'fx-sapphire-arc'
  },
  {
    reset: 7,
    id: 'ruby',
    nameI18nKey: 'ranks.reset.ruby.name',
    effectI18nKey: 'ranks.reset.ruby.effect',
    primaryHex: '#F43F5E',
    badgeClasses: 'bg-rose-950 text-rose-300 border-rose-500',
    plateClasses: 'border-rose-500/90 bg-gradient-to-r from-slate-900 to-rose-950/50',
    nameTextClasses: 'text-rose-200',
    suctionEffectId: 'fx-ruby-pulse'
  },
  {
    reset: 8,
    id: 'amethyst',
    nameI18nKey: 'ranks.reset.amethyst.name',
    effectI18nKey: 'ranks.reset.amethyst.effect',
    primaryHex: '#A855F7',
    badgeClasses: 'bg-purple-950 text-purple-300 border-purple-400',
    plateClasses: 'border-purple-400/90 bg-gradient-to-r from-slate-900 to-purple-950/50',
    nameTextClasses: 'text-purple-200',
    suctionEffectId: 'fx-amethyst-aura'
  },
  {
    reset: 9,
    id: 'obsidian',
    nameI18nKey: 'ranks.reset.obsidian.name',
    effectI18nKey: 'ranks.reset.obsidian.effect',
    primaryHex: '#F97316',
    badgeClasses: 'bg-zinc-950 text-orange-400 border-orange-500',
    plateClasses: 'border-orange-500 bg-zinc-950 shadow-orange-500/20',
    nameTextClasses: 'text-orange-300',
    suctionEffectId: 'fx-obsidian-magma'
  },
  {
    reset: 10,
    id: 'mythic',
    nameI18nKey: 'ranks.reset.mythic.name',
    effectI18nKey: 'ranks.reset.mythic.effect',
    primaryHex: '#EC4899',
    badgeClasses: 'bg-gradient-to-r from-fuchsia-600 via-amber-400 to-cyan-400 text-slate-950 font-black border-white',
    plateClasses: 'border-fuchsia-400 bg-slate-950 animate-prism-border',
    nameTextClasses: 'text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-300 via-amber-200 to-cyan-300',
    suctionEffectId: 'fx-mythic-prism'
  }
];
