<script lang="ts">
  // ============================================================================
  // PERFIL COMPLETO: PROTECCIÓN DE CUENTA (GOOGLE/EMAIL), RESET, ELO E HISTORIAL
  // ============================================================================
  import { onDestroy, onMount } from 'svelte';
  import { t } from '$lib/i18n';
  import { authStore } from '$lib/stores/authStore';
  import { soundManager } from '$lib/audio/soundManager';
  import { getSupabaseClient, isSupabaseConfigured } from '$lib/services/supabaseClient';
  import PlayerPlate from '$lib/components/progression/PlayerPlate.svelte';
  import ResetCeremonyModal from '$lib/components/progression/ResetCeremonyModal.svelte';

  interface MatchHistoryItem {
    matchId: string;
    mode: string;
    boardSize: number;
    pairsCaptured: number;
    eloDelta: number;
    outcome: 'WIN' | 'DRAW' | 'LOSS';
    endedAt: string | null;
  }

  let nicknameInput = $state($authStore.username);
  let emailInput = $state('');
  let emailFeedback = $state<string | null>(null);
  let authError = $state<string | null>(null);
  let showResetModal = $state(false);
  let recentMatches = $state<MatchHistoryItem[]>([]);
  let nowMs = $state(Date.now());

  const cloudAvailable = isSupabaseConfigured();
  const timer = setInterval(() => {
    nowMs = Date.now();
  }, 1000);
  onDestroy(() => clearInterval(timer));

  // Calcula el tiempo restante del bono x2.0 / x1.5 XP si está vigente
  const boostRemainingText = $derived.by(() => {
    if (!$authStore.xpBoostExpiresAt || $authStore.xpBoostMultiplier <= 1) return null;
    const diffSec = Math.floor((new Date($authStore.xpBoostExpiresAt).getTime() - nowMs) / 1000);
    if (diffSec <= 0) return null;
    const hours = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  });

  async function loadRecentMatches() {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return;

    const { data, error } = await supabase
      .from('match_players')
      .select(
        'match_id, pairs_captured, elo_delta, matches!inner(mode, board_size, winner_id, is_draw, ended_at)'
      )
      .eq('user_id', uid)
      .order('match_id', { ascending: false })
      .limit(10);

    if (error || !data) return;

    recentMatches = data.map((row) => {
      const m = Array.isArray(row.matches) ? row.matches[0] : row.matches;
      const outcome: 'WIN' | 'DRAW' | 'LOSS' = m?.is_draw
        ? 'DRAW'
        : m?.winner_id === uid
          ? 'WIN'
          : 'LOSS';
      return {
        matchId: String(row.match_id),
        mode: String(m?.mode ?? 'CLASSIC'),
        boardSize: Number(m?.board_size ?? 52),
        pairsCaptured: Number(row.pairs_captured ?? 0),
        eloDelta: Number(row.elo_delta ?? 0),
        outcome,
        endedAt: (m?.ended_at as string | null) ?? null
      };
    });
  }

  onMount(() => {
    void loadRecentMatches();
  });

  async function handleSaveNickname() {
    authError = null;
    const res = await authStore.updateUsername(nicknameInput);
    if (!res.ok && res.error) authError = res.error;
  }

  async function handleLinkGoogle() {
    authError = null;
    const res = await authStore.linkWithGoogle();
    if (!res.ok && res.error) authError = res.error;
  }

  async function handleLinkEmail() {
    authError = null;
    emailFeedback = null;
    const res = await authStore.linkWithEmail(emailInput);
    if (res.ok) {
      emailFeedback = $t('profile.emailSent');
      emailInput = '';
    } else if (res.error) {
      authError = res.error;
    }
  }

  async function handleConfirmReset() {
    const ok = await authStore.triggerReset();
    if (ok) {
      soundManager.play('resetAscend');
      soundManager.vibrate([40, 30, 80]);
    }
    showResetModal = false;
  }
</script>

<div class="mx-auto max-w-2xl space-y-6">
  <h1 class="text-2xl sm:text-3xl font-black text-white">{$t('profile.title')}</h1>

  <!-- Banner de multiplicador de XP activo (ej. Campeón Semanal x2.0 por 48h) -->
  {#if boostRemainingText}
    <div class="rounded-2xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-3 text-sm font-black text-emerald-200">
      {$t('profile.boostBanner', {
        mult: $authStore.xpBoostMultiplier.toFixed(1),
        time: boostRemainingText
      })}
    </div>
  {/if}

  <PlayerPlate
    username={$authStore.username}
    level={$authStore.level}
    resetCount={$authStore.resetCount}
    currentXp={$authStore.currentXp}
    activeBadge={$authStore.activeBadge}
    xpBoostMultiplier={boostRemainingText ? $authStore.xpBoostMultiplier : 1.0}
    showXpBar={true}
  />

  {#if $authStore.level >= 100}
    <button
      type="button"
      onclick={() => (showResetModal = true)}
      class="w-full rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-500 py-4 text-base font-black text-slate-950 shadow-xl shadow-amber-500/25 animate-pulse hover:brightness-110 transition-all"
    >
      ✦ {$t('progression.triggerResetBtn')} ✦
    </button>
  {/if}

  <!-- Métricas acumuladas + Elo competitivo -->
  <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
    <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 text-center">
      <div class="text-[11px] text-slate-400">{$t('profile.eloLabel')}</div>
      <div class="mt-1 font-mono text-xl font-black text-violet-300">{$authStore.eloRating}</div>
    </div>
    <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 text-center">
      <div class="text-[11px] text-slate-400">{$t('profile.statsPlayed')}</div>
      <div class="mt-1 font-mono text-xl font-black text-white">{$authStore.matchesPlayed}</div>
    </div>
    <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 text-center">
      <div class="text-[11px] text-slate-400">{$t('profile.statsWins')}</div>
      <div class="mt-1 font-mono text-xl font-black text-emerald-300">{$authStore.matchesWon}</div>
    </div>
    <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 text-center">
      <div class="text-[11px] text-slate-400">{$t('profile.statsPairs')}</div>
      <div class="mt-1 font-mono text-xl font-black text-amber-300">{$authStore.totalPairsCaptured}</div>
    </div>
    <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 text-center col-span-2 sm:col-span-1">
      <div class="text-[11px] text-slate-400">{$t('profile.statsStreak')}</div>
      <div class="mt-1 font-mono text-xl font-black text-sky-300">{$authStore.bestWinStreak}</div>
    </div>
  </div>

  <!-- Edición de apodo -->
  <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
    <label for="profile-nickname" class="block text-xs font-bold uppercase tracking-wider text-slate-400">
      {$t('auth.nicknameLabel')}
    </label>
    <div class="flex gap-2">
      <input
        id="profile-nickname"
        type="text"
        maxlength="24"
        bind:value={nicknameInput}
        class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
      />
      <button
        type="button"
        onclick={handleSaveNickname}
        class="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 transition-colors"
      >
        {$t('auth.saveNickname')}
      </button>
    </div>
  </div>

  <!-- Vinculación opcional de cuenta invitada en 1 clic -->
  {#if $authStore.isGuest}
    <div class="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-5 space-y-4">
      <div>
        <h2 class="text-sm font-black text-amber-300">{$t('profile.protectTitle')}</h2>
        <p class="mt-1 text-xs text-slate-400">{$t('profile.protectDesc')}</p>
      </div>

      {#if !cloudAvailable}
        <p class="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
          {$t('profile.localOnlyNotice')}
        </p>
      {:else}
        <button
          type="button"
          onclick={handleLinkGoogle}
          class="w-full rounded-xl bg-white py-2.5 text-xs font-black text-slate-950 hover:bg-slate-200 transition-colors"
        >
          {$t('profile.linkGoogle')}
        </button>

        <div class="flex gap-2">
          <input
            type="email"
            bind:value={emailInput}
            placeholder={$t('profile.emailPlaceholder')}
            class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
          />
          <button
            type="button"
            onclick={handleLinkEmail}
            class="rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
          >
            {$t('profile.linkEmailBtn')}
          </button>
        </div>
      {/if}

      {#if emailFeedback}
        <p class="text-xs font-semibold text-emerald-300">{emailFeedback}</p>
      {/if}
      {#if authError}
        <p class="text-xs font-semibold text-rose-300">{authError}</p>
      {/if}
    </div>
  {/if}

  <!-- Historial reciente de partidas online -->
  {#if cloudAvailable}
    <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
      <h2 class="text-sm font-extrabold uppercase tracking-wider text-slate-300">
        {$t('profile.recentMatches')}
      </h2>

      {#if recentMatches.length === 0}
        <p class="text-xs text-slate-500">{$t('profile.noMatchesYet')}</p>
      {:else}
        <div class="divide-y divide-slate-800">
          {#each recentMatches as item (item.matchId)}
            <div class="flex items-center justify-between py-2.5 text-xs">
              <div class="flex items-center gap-2.5">
                <span
                  class="rounded-md px-2 py-0.5 font-black {item.outcome === 'WIN'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : item.outcome === 'DRAW'
                      ? 'bg-slate-700 text-slate-200'
                      : 'bg-rose-500/20 text-rose-300'}"
                >
                  {item.outcome === 'WIN'
                    ? $t('profile.outcomeWin')
                    : item.outcome === 'DRAW'
                      ? $t('profile.outcomeDraw')
                      : $t('profile.outcomeLoss')}
                </span>
                <span class="font-bold text-slate-200">{$t(`mode.${item.mode}`)}</span>
                <span class="text-slate-500">({item.boardSize})</span>
              </div>
              <div class="flex items-center gap-3 font-mono">
                <span class="text-amber-300">{item.pairsCaptured} {$t('game.pairsUnit')}</span>
                <span class={item.eloDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {item.eloDelta >= 0 ? `+${item.eloDelta}` : item.eloDelta} Elo
                </span>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

<ResetCeremonyModal
  isOpen={showResetModal}
  username={$authStore.username}
  currentResetCount={$authStore.resetCount}
  onConfirm={handleConfirmReset}
  onCancel={() => (showResetModal = false)}
/>
