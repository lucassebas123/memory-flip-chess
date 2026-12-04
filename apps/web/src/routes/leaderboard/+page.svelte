<script lang="ts">
  // ============================================================================
  // RANKINGS COMPETITIVOS EN VIVO (SOLO DIARIO Y SEMANAL)
  // Consulta public.leaderboard_entries filtrado por la clave de período actual
  // en huso horario Argentina (UTC-3), sin tabla anual para mantener competencia.
  // ============================================================================
  import { onDestroy, onMount } from 'svelte';
  import { t } from '$lib/i18n';
  import { getSupabaseClient } from '$lib/services/supabaseClient';
  import type { LeaderboardPeriodType } from '@memory-flip-chess/shared';
  import PlayerPlate from '$lib/components/progression/PlayerPlate.svelte';

  interface LeaderboardRowView {
    rank: number;
    userId: string;
    username: string;
    level: number;
    resetCount: number;
    activeBadge: string | null;
    wins: number;
    rp: number;
  }

  let activeTab = $state<LeaderboardPeriodType>('DAILY');
  let nowMs = $state(Date.now());
  let isLoading = $state(false);
  let isLiveConnected = $state(false);
  let rows = $state<LeaderboardRowView[]>([]);

  const DEMO_ROWS: LeaderboardRowView[] = [
    { rank: 1, userId: 'demo-1', username: 'Kael', level: 88, resetCount: 4, wins: 14, rp: 485, activeBadge: 'WEEKLY_KING' },
    { rank: 2, userId: 'demo-2', username: 'NovaFlip', level: 64, resetCount: 2, wins: 11, rp: 390, activeBadge: 'DAILY_CHAMP' },
    { rank: 3, userId: 'demo-3', username: 'TacticAce', level: 42, resetCount: 1, wins: 9, rp: 315, activeBadge: null }
  ];

  const timer = setInterval(() => {
    nowMs = Date.now();
  }, 1000);
  onDestroy(() => clearInterval(timer));

  /** Calcula la clave exacta del día ('YYYY-MM-DD') o semana ISO ('YYYY-Wxx') en UTC-3 */
  function getCurrentPeriodKey(periodType: LeaderboardPeriodType): string {
    const utcMinus3 = new Date(Date.now() - 3 * 60 * 60 * 1000);
    const year = utcMinus3.getUTCFullYear();
    const month = String(utcMinus3.getUTCMonth() + 1).padStart(2, '0');
    const day = String(utcMinus3.getUTCDate()).padStart(2, '0');

    if (periodType === 'DAILY') {
      return `${year}-${month}-${day}`;
    }

    // Cálculo ISO-8601 de número de semana (coincide con PostgreSQL IYYY-"W"IW)
    const temp = new Date(Date.UTC(year, utcMinus3.getUTCMonth(), utcMinus3.getUTCDate()));
    const dayNum = temp.getUTCDay() || 7;
    temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
    const isoYear = temp.getUTCFullYear();
    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const weekNo = Math.ceil((((temp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `${isoYear}-W${String(weekNo).padStart(2, '0')}`;
  }

  /** Consulta el Top 50 del período activo en Supabase */
  async function loadLeaderboard(periodType: LeaderboardPeriodType) {
    const supabase = getSupabaseClient();
    if (!supabase) {
      isLiveConnected = false;
      rows = DEMO_ROWS;
      return;
    }

    isLiveConnected = true;
    isLoading = true;
    const periodKey = getCurrentPeriodKey(periodType);

    const { data, error } = await supabase
      .from('leaderboard_entries')
      .select(
        'user_id, ranking_points, matches_won, profiles!inner(username, level, reset_count, active_badge, badge_expires_at)'
      )
      .eq('period_type', periodType)
      .eq('period_key', periodKey)
      .order('ranking_points', { ascending: false })
      .order('matches_won', { ascending: false })
      .order('updated_at', { ascending: true })
      .limit(50);

    isLoading = false;

    if (error || !data) {
      rows = [];
      return;
    }

    const now = Date.now();
    rows = data.map((entry, idx) => {
      const profRaw = Array.isArray(entry.profiles) ? entry.profiles[0] : entry.profiles;
      const badgeValid =
        profRaw?.badge_expires_at && new Date(profRaw.badge_expires_at).getTime() > now;
      return {
        rank: idx + 1,
        userId: String(entry.user_id),
        username: String(profRaw?.username ?? 'Player'),
        level: Number(profRaw?.level ?? 1),
        resetCount: Number(profRaw?.reset_count ?? 0),
        activeBadge: badgeValid ? (profRaw?.active_badge as string | null) : null,
        wins: Number(entry.matches_won ?? 0),
        rp: Number(entry.ranking_points ?? 0)
      };
    });
  }

  onMount(() => {
    void loadLeaderboard(activeTab);
  });

  function selectTab(nextTab: LeaderboardPeriodType) {
    activeTab = nextTab;
    void loadLeaderboard(nextTab);
  }

  const countdownText = $derived.by(() => {
    const utcMinus3OffsetMs = -3 * 60 * 60 * 1000;
    const localNow = new Date(nowMs + utcMinus3OffsetMs);
    const nextReset = new Date(localNow);
    nextReset.setUTCHours(24, 0, 0, 0);

    if (activeTab === 'WEEKLY') {
      const dayOfWeek = localNow.getUTCDay();
      const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
      nextReset.setUTCDate(localNow.getUTCDate() + (daysUntilMonday - 1));
    }

    const diffSec = Math.max(0, Math.floor((nextReset.getTime() - localNow.getTime()) / 1000));
    const days = Math.floor(diffSec / 86400);
    const hours = Math.floor((diffSec % 86400) / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return days > 0 ? `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  });
</script>

<div class="space-y-6">
  <header class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <div class="flex items-center gap-2.5">
        <h1 class="text-2xl sm:text-3xl font-black text-white">{$t('leaderboard.title')}</h1>
        {#if isLiveConnected}
          <span class="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
            ● {$t('leaderboard.liveBadge')}
          </span>
        {/if}
      </div>
      <p class="mt-1 text-sm text-slate-400">{$t('leaderboard.subtitle')}</p>
    </div>

    <div class="flex items-center gap-2">
      <div class="rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 font-mono text-xs font-bold text-amber-300">
        ⏱ {$t('leaderboard.resetsIn', { time: countdownText })}
      </div>
      {#if isLiveConnected}
        <button
          type="button"
          onclick={() => loadLeaderboard(activeTab)}
          class="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
        >
          ↻ {$t('leaderboard.refreshBtn')}
        </button>
      {/if}
    </div>
  </header>

  <div class="inline-flex rounded-2xl border border-slate-800 bg-slate-900 p-1">
    <button
      type="button"
      onclick={() => selectTab('DAILY')}
      class="rounded-xl px-4 py-2 text-sm font-bold transition-colors {activeTab === 'DAILY'
        ? 'bg-amber-400 text-slate-950'
        : 'text-slate-300 hover:text-white'}"
    >
      {$t('leaderboard.dailyTab')}
    </button>
    <button
      type="button"
      onclick={() => selectTab('WEEKLY')}
      class="rounded-xl px-4 py-2 text-sm font-bold transition-colors {activeTab === 'WEEKLY'
        ? 'bg-amber-400 text-slate-950'
        : 'text-slate-300 hover:text-white'}"
    >
      {$t('leaderboard.weeklyTab')}
    </button>
  </div>

  {#if !isLiveConnected}
    <div class="rounded-2xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-200">
      {$t('leaderboard.demoNotice')}
    </div>
  {/if}

  <div class="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/80">
    <div class="grid grid-cols-[48px_1fr_80px_96px] border-b border-slate-800 bg-slate-950/70 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-400">
      <span>{$t('leaderboard.colRank')}</span>
      <span>{$t('leaderboard.colPlayer')}</span>
      <span class="text-right">{$t('leaderboard.colWins')}</span>
      <span class="text-right">{$t('leaderboard.colRp')}</span>
    </div>

    {#if isLoading}
      <div class="p-8 text-center text-sm text-slate-400 animate-pulse">...</div>
    {:else if rows.length === 0}
      <div class="p-8 text-center text-sm text-slate-400">{$t('leaderboard.emptyPeriod')}</div>
    {:else}
      <div class="divide-y divide-slate-800/80">
        {#each rows as row (row.userId)}
          <div class="grid grid-cols-[48px_1fr_80px_96px] items-center px-4 py-3 gap-2">
            <span
              class="font-mono text-lg font-black {row.rank === 1
                ? 'text-amber-300'
                : row.rank === 2
                  ? 'text-slate-200'
                  : row.rank === 3
                    ? 'text-orange-400'
                    : 'text-slate-500'}"
            >
              #{row.rank}
            </span>
            <PlayerPlate
              username={row.username}
              level={row.level}
              resetCount={row.resetCount}
              activeBadge={row.activeBadge}
              compact={true}
            />
            <span class="text-right font-mono text-sm font-bold text-slate-300">{row.wins}</span>
            <span class="text-right font-mono text-sm font-black text-amber-300">{row.rp} RP</span>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
