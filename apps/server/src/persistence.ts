// ==============================================================================
// PERSISTENCIA AUTORITATIVA DESDE PARTYKIT HACIA SUPABASE (SERVICE ROLE)
// Se ejecuta únicamente al finalizar una partida online para evitar escrituras
// por cada movimiento y mantener latencia mínima en el tablero. Si las variables
// de entorno de Supabase no están configuradas en desarrollo local, omite sin error.
// ==============================================================================

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { calculateMatchRewards } from '@memory-flip-chess/shared';
import type { InternalGameState, PlayerSide } from '@memory-flip-chess/shared';
import { calculateDynamicElo } from './elo';

export interface ServerEnvConfig {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  CRON_SECRET?: string;
}

interface ProfileRow {
  id: string;
  elo_rating: number;
  matches_played: number;
  matches_won: number;
  matches_drawn: number;
  total_pairs_captured: number;
  current_win_streak: number;
  best_win_streak: number;
  xp_boost_multiplier: number;
  xp_boost_expires_at: string | null;
}

/** Construye un cliente Supabase administrativo si existen credenciales válidas */
export function createServiceSupabaseClient(env: ServerEnvConfig): SupabaseClient | null {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

/**
 * Persiste una partida online finalizada en `matches` y `match_players`,
 * actualiza estadísticas/Elo y ejecuta el RPC `apply_match_rewards` para
 * acreditar XP (con multiplicador vigente) y RP en Diario y Semanal.
 */
export async function persistCompletedOnlineMatch(
  state: InternalGameState,
  env: ServerEnvConfig
): Promise<void> {
  const supabase = createServiceSupabaseClient(env);
  if (!supabase) return;

  const left = state.players.LEFT;
  const right = state.players.RIGHT;
  if (!left || !right) return;

  // Solo persistir si ambos asientos tienen UUID registrado en Supabase Auth
  if (!left.userId || !right.userId) return;

  // Evitar registrar abandonos instantáneos sin jugadas reales
  if (state.finishReason === 'FORFEIT' && state.turnNumber < 2) return;

  const { data: profilesData, error: profileError } = await supabase
    .from('profiles')
    .select(
      'id, elo_rating, matches_played, matches_won, matches_drawn, total_pairs_captured, current_win_streak, best_win_streak, xp_boost_multiplier, xp_boost_expires_at'
    )
    .in('id', [left.userId, right.userId]);

  if (profileError || !profilesData || profilesData.length === 0) return;

  const byId = new Map<string, ProfileRow>();
  for (const row of profilesData as ProfileRow[]) {
    byId.set(row.id, row);
  }

  const leftProfile = byId.get(left.userId);
  const rightProfile = byId.get(right.userId);
  if (!leftProfile || !rightProfile) return;

  const durationSeconds =
    state.startedAt && state.endedAt
      ? Math.max(1, Math.round((state.endedAt - state.startedAt) / 1000))
      : null;

  const winnerUserId =
    state.isDraw || !state.winnerSide ? null : state.players[state.winnerSide]?.userId ?? null;

  const matchStatus = state.finishReason === 'FORFEIT' ? 'FORFEITED' : 'COMPLETED';

  // 1. Insertar registro maestro en public.matches
  const { data: matchRow, error: matchInsertError } = await supabase
    .from('matches')
    .insert({
      room_code: state.roomId.toUpperCase(),
      mode: state.mode,
      status: matchStatus,
      board_size: state.boardSize,
      deck_id: state.deckId,
      winner_id: winnerUserId,
      is_draw: state.isDraw,
      total_turns: state.turnNumber,
      duration_seconds: durationSeconds,
      started_at: state.startedAt ? new Date(state.startedAt).toISOString() : new Date().toISOString(),
      ended_at: state.endedAt ? new Date(state.endedAt).toISOString() : new Date().toISOString()
    })
    .select('id')
    .single();

  if (matchInsertError || !matchRow) return;
  const matchId = matchRow.id as string;

  // 2. Calcular Elo, estadísticas y recompensas para cada participante
  const sides: readonly PlayerSide[] = ['LEFT', 'RIGHT'];
  for (const side of sides) {
    const slot = side === 'LEFT' ? left : right;
    const profile = side === 'LEFT' ? leftProfile : rightProfile;
    const oppProfile = side === 'LEFT' ? rightProfile : leftProfile;
    if (!slot.userId) continue;

    const outcome: 'WIN' | 'DRAW' | 'LOSS' = state.isDraw
      ? 'DRAW'
      : state.winnerSide === side
        ? 'WIN'
        : 'LOSS';

    const eloScore: 1 | 0.5 | 0 = outcome === 'WIN' ? 1 : outcome === 'DRAW' ? 0.5 : 0;
    const eloResult = calculateDynamicElo({
      playerElo: profile.elo_rating,
      opponentElo: oppProfile.elo_rating,
      playerMatchesPlayed: profile.matches_played,
      actualScore: eloScore
    });

    const nextWinStreak = outcome === 'WIN' ? profile.current_win_streak + 1 : 0;
    const nextBestStreak = Math.max(profile.best_win_streak, nextWinStreak);
    const avgMoveMs =
      slot.turnsTaken > 0 ? Math.round(slot.totalMoveTimeMs / slot.turnsTaken) : null;

    // Insertar fila de participante en match_players
    await supabase.from('match_players').insert({
      match_id: matchId,
      user_id: slot.userId,
      side,
      is_bot: false,
      bot_level: null,
      pairs_captured: slot.capturedPairs.length,
      turns_taken: slot.turnsTaken,
      max_combo_streak: slot.maxCombo,
      avg_move_time_ms: avgMoveMs,
      elo_before: profile.elo_rating,
      elo_delta: eloResult.delta
    });

    // Actualizar contadores agregados y nuevo Elo en profiles
    await supabase
      .from('profiles')
      .update({
        elo_rating: eloResult.newElo,
        matches_played: profile.matches_played + 1,
        matches_won: profile.matches_won + (outcome === 'WIN' ? 1 : 0),
        matches_drawn: profile.matches_drawn + (outcome === 'DRAW' ? 1 : 0),
        total_pairs_captured: profile.total_pairs_captured + slot.capturedPairs.length,
        current_win_streak: nextWinStreak,
        best_win_streak: nextBestStreak
      })
      .eq('id', slot.userId);

    // Calcular XP base y RP (el RPC en PostgreSQL aplica el bono x2 vigente de forma atómica)
    const rewards = calculateMatchRewards({
      outcome,
      pairsCaptured: slot.capturedPairs.length,
      maxComboStreak: slot.maxCombo,
      isOnlineMatch: true,
      consecutiveWinsAfterMatch: nextWinStreak,
      activeXpBoostMultiplier: 1.0,
      isXpBoostActive: false
    });

    await supabase.rpc('apply_match_rewards', {
      p_user_id: slot.userId,
      p_xp_base: rewards.baseXp,
      p_rp_gained: rewards.rankingPoints,
      p_won: outcome === 'WIN',
      p_ignore_boost: false
    });
  }
}

/** Invoca la liquidación idempotente de los períodos Diario y Semanal recién cerrados */
export async function triggerPeriodSettlement(env: ServerEnvConfig) {
  const supabase = createServiceSupabaseClient(env);
  if (!supabase) {
    return { configured: false, result: null };
  }
  const { data, error } = await supabase.rpc('settle_previous_periods');
  if (error) {
    throw new Error(error.message);
  }
  return { configured: true, result: data };
}
