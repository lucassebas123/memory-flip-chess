// ==============================================================================
// STORE DE IDENTIDAD, PROGRESIÓN Y AUTENTICACIÓN SIN FRICCIÓN (SUPABASE + LOCAL)
// - Al abrir la app inicia sesión anónima silenciosa en Supabase Auth (si está
//   configurado), asignando un UUID real desde la primera partida.
// - Permite vincular Google o correo (Magic Link) en 1 clic conservando el mismo
//   UUID, nivel, resets, historial y bonos activos.
// ==============================================================================

import { browser } from '$app/environment';
import { writable } from 'svelte/store';
import {
  applyXpToLevel,
  calculateMatchRewards,
  executePrestigeReset
} from '@memory-flip-chess/shared';
import type { LeaderboardBadgeId, MatchRewardBreakdown } from '@memory-flip-chess/shared';
import { getSupabaseClient } from '$lib/services/supabaseClient';

export interface LocalPlayerProfile {
  userId: string;
  username: string;
  isGuest: boolean;
  cloudSynced: boolean;
  eloRating: number;
  level: number;
  currentXp: number;
  resetCount: number;
  matchesPlayed: number;
  matchesWon: number;
  matchesDrawn: number;
  totalPairsCaptured: number;
  currentWinStreak: number;
  bestWinStreak: number;
  activeBadge: LeaderboardBadgeId | null;
  badgeExpiresAt: string | null;
  xpBoostMultiplier: number;
  xpBoostExpiresAt: string | null;
}

interface CloudProfileRow {
  id: string;
  username: string;
  is_guest: boolean;
  elo_rating: number;
  level: number;
  current_xp: number;
  reset_count: number;
  matches_played: number;
  matches_won: number;
  matches_drawn: number;
  total_pairs_captured: number;
  current_win_streak: number;
  best_win_streak: number;
  active_badge: LeaderboardBadgeId | null;
  badge_expires_at: string | null;
  xp_boost_multiplier: number;
  xp_boost_expires_at: string | null;
}

const STORAGE_KEY = 'mfc_profile_v1';

function generateGuestUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000001';
}

function createDefaultGuestProfile(): LocalPlayerProfile {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return {
    userId: generateGuestUuid(),
    username: `Player_${suffix}`,
    isGuest: true,
    cloudSynced: false,
    eloRating: 1000,
    level: 1,
    currentXp: 0,
    resetCount: 0,
    matchesPlayed: 0,
    matchesWon: 0,
    matchesDrawn: 0,
    totalPairsCaptured: 0,
    currentWinStreak: 0,
    bestWinStreak: 0,
    activeBadge: null,
    badgeExpiresAt: null,
    xpBoostMultiplier: 1.0,
    xpBoostExpiresAt: null
  };
}

function loadInitialProfile(): LocalPlayerProfile {
  if (!browser) return createDefaultGuestProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultGuestProfile();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return { ...createDefaultGuestProfile(), ...(JSON.parse(raw) as Partial<LocalPlayerProfile>) };
  } catch {
    return createDefaultGuestProfile();
  }
}

function createAuthStore() {
  const { subscribe, update, set } = writable<LocalPlayerProfile>(loadInitialProfile());
  let initialized = false;

  function persist(profile: LocalPlayerProfile) {
    if (browser) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    }
  }

  /** Hidrata el store local con los datos autoritativos de public.profiles en Supabase */
  async function hydrateFromCloud(userId: string, isAnonymousUser: boolean) {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) return;
    const row = data as CloudProfileRow;

    // Si el usuario ya vinculó un proveedor permanente, reflejar is_guest = false
    if (!isAnonymousUser && row.is_guest) {
      await supabase.from('profiles').update({ is_guest: false }).eq('id', userId);
    }

    const now = Date.now();
    const boostValid =
      row.xp_boost_expires_at !== null && new Date(row.xp_boost_expires_at).getTime() > now;
    const badgeValid =
      row.badge_expires_at !== null && new Date(row.badge_expires_at).getTime() > now;

    const hydrated: LocalPlayerProfile = {
      userId: row.id,
      username: row.username,
      isGuest: isAnonymousUser,
      cloudSynced: true,
      eloRating: row.elo_rating,
      level: row.level,
      currentXp: row.current_xp,
      resetCount: row.reset_count,
      matchesPlayed: row.matches_played,
      matchesWon: row.matches_won,
      matchesDrawn: row.matches_drawn,
      totalPairsCaptured: row.total_pairs_captured,
      currentWinStreak: row.current_win_streak,
      bestWinStreak: row.best_win_streak,
      activeBadge: badgeValid ? row.active_badge : null,
      badgeExpiresAt: badgeValid ? row.badge_expires_at : null,
      xpBoostMultiplier: boostValid ? Number(row.xp_boost_multiplier) : 1.0,
      xpBoostExpiresAt: boostValid ? row.xp_boost_expires_at : null
    };

    set(hydrated);
    persist(hydrated);
  }

  return {
    subscribe,
    set,

    /** Inicializa sesión anónima silenciosa en Supabase y verifica liquidación de períodos */
    async init(): Promise<void> {
      if (!browser || initialized) return;
      initialized = true;

      const supabase = getSupabaseClient();
      if (!supabase) return;

      const { data: sessionData } = await supabase.auth.getSession();
      let user = sessionData.session?.user ?? null;

      // Fricción cero: si no existe sesión, crear sesión anónima real en segundo plano
      if (!user) {
        const { data: anonData } = await supabase.auth.signInAnonymously();
        user = anonData.user ?? null;
      }

      if (!user) return;

      // Respaldo On-Login: liquida premios del día/semana anterior si aún no corrió el cron
      await supabase.rpc('settle_previous_periods').then(
        () => undefined,
        () => undefined
      );

      await hydrateFromCloud(user.id, Boolean(user.is_anonymous));
    },

    /** Recarga el perfil desde Supabase (útil tras concluir una partida online) */
    async refreshFromCloud(): Promise<void> {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        await hydrateFromCloud(data.user.id, Boolean(data.user.is_anonymous));
      }
    },

    /** Actualiza el apodo del jugador local y en la nube si hay sesión Supabase */
    async updateUsername(rawName: string): Promise<{ ok: boolean; error?: string }> {
      const cleaned = rawName.trim().slice(0, 24);
      if (cleaned.length < 2) return { ok: false, error: 'Too short' };

      const supabase = getSupabaseClient();
      if (supabase) {
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const { error } = await supabase
            .from('profiles')
            .update({ username: cleaned })
            .eq('id', userData.user.id);
          if (error) {
            return { ok: false, error: error.message };
          }
        }
      }

      update((profile) => {
        const next = { ...profile, username: cleaned };
        persist(next);
        return next;
      });
      return { ok: true };
    },

    /** Vincula la cuenta invitada actual con Google OAuth conservando el mismo UUID */
    async linkWithGoogle(): Promise<{ ok: boolean; error?: string }> {
      const supabase = getSupabaseClient();
      if (!supabase) return { ok: false, error: 'Supabase not configured' };

      const redirectTo = browser ? `${window.location.origin}/profile` : undefined;
      const { error } = await supabase.auth.linkIdentity({
        provider: 'google',
        options: { redirectTo }
      });

      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },

    /** Vincula un correo a la sesión anónima actual mediante enlace de confirmación */
    async linkWithEmail(email: string): Promise<{ ok: boolean; error?: string }> {
      const supabase = getSupabaseClient();
      if (!supabase) return { ok: false, error: 'Supabase not configured' };

      const cleaned = email.trim();
      if (!cleaned.includes('@')) return { ok: false, error: 'Invalid email' };

      const { error } = await supabase.auth.updateUser({ email: cleaned });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },

    /** Calcula y registra recompensas locales (en online sincroniza además con Supabase) */
    recordMatchOutcome(params: {
      outcome: 'WIN' | 'DRAW' | 'LOSS';
      pairsCaptured: number;
      maxComboStreak: number;
      isOnlineMatch: boolean;
    }): MatchRewardBreakdown {
      let computedRewards: MatchRewardBreakdown = {
        baseXp: 0,
        appliedXpMultiplier: 1,
        finalXp: 0,
        rankingPoints: 0
      };

      update((profile) => {
        const nextWinStreak = params.outcome === 'WIN' ? profile.currentWinStreak + 1 : 0;
        const isBoostActive =
          profile.xpBoostExpiresAt !== null &&
          new Date(profile.xpBoostExpiresAt).getTime() > Date.now();

        computedRewards = calculateMatchRewards({
          outcome: params.outcome,
          pairsCaptured: params.pairsCaptured,
          maxComboStreak: params.maxComboStreak,
          isOnlineMatch: params.isOnlineMatch,
          consecutiveWinsAfterMatch: nextWinStreak,
          activeXpBoostMultiplier: profile.xpBoostMultiplier,
          isXpBoostActive: isBoostActive
        });

        const levelResult = applyXpToLevel(profile.level, profile.currentXp, computedRewards.finalXp);

        const nextProfile: LocalPlayerProfile = {
          ...profile,
          level: levelResult.newLevel,
          currentXp: levelResult.newCurrentXp,
          matchesPlayed: profile.matchesPlayed + 1,
          matchesWon: profile.matchesWon + (params.outcome === 'WIN' ? 1 : 0),
          matchesDrawn: profile.matchesDrawn + (params.outcome === 'DRAW' ? 1 : 0),
          totalPairsCaptured: profile.totalPairsCaptured + params.pairsCaptured,
          currentWinStreak: nextWinStreak,
          bestWinStreak: Math.max(profile.bestWinStreak, nextWinStreak)
        };

        persist(nextProfile);
        return nextProfile;
      });

      // Tras concluir una partida online, refrescar perfil autoritativo desde Supabase
      if (params.isOnlineMatch) {
        setTimeout(() => {
          void this.refreshFromCloud();
        }, 1200);
      }

      return computedRewards;
    },

    /** Ejecuta la Ceremonia de Reset (vía RPC en Supabase o local si no hay nube) */
    async triggerReset(): Promise<boolean> {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { error } = await supabase.rpc('trigger_player_reset');
        if (error) return false;
        await this.refreshFromCloud();
        return true;
      }

      let succeeded = false;
      update((profile) => {
        if (profile.level < 100) return profile;
        const result = executePrestigeReset(profile.level, profile.resetCount);
        const nextProfile: LocalPlayerProfile = {
          ...profile,
          level: result.newLevel,
          currentXp: result.newCurrentXp,
          resetCount: result.newResetCount
        };
        persist(nextProfile);
        succeeded = true;
        return nextProfile;
      });
      return succeeded;
    }
  };
}

export const authStore = createAuthStore();
