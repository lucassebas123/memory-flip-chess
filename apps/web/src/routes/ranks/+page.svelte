<script lang="ts">
  // ============================================================================
  // CÓDICE DE PROGRESIÓN Y PRESTIGIO (/ranks)
  // Reúne el previsualizador interactivo, la galería completa de los 11 Resets,
  // la escalera de niveles 1..100 y la vitrina de premios Diario y Semanal.
  // ============================================================================
  import { t } from '$lib/i18n';
  import { authStore } from '$lib/stores/authStore';
  import {
    DAILY_LEADERBOARD_REWARDS,
    LEVEL_TIERS,
    RESET_TIERS,
    WEEKLY_LEADERBOARD_REWARDS
  } from '@memory-flip-chess/shared';
  import RankPreviewer from '$lib/components/progression/RankPreviewer.svelte';
  import PlayerPlate from '$lib/components/progression/PlayerPlate.svelte';
</script>

<div class="space-y-8">
  <header class="space-y-1.5">
    <h1 class="text-2xl sm:text-3xl font-black text-white">{$t('ranks.pageTitle')}</h1>
    <p class="text-sm text-slate-400">{$t('ranks.pageSubtitle')}</p>
  </header>

  <!-- 1. Previsualizador en vivo ("Tu Placa del Futuro") -->
  <RankPreviewer />

  <!-- 2. Galería oficial de los 11 Tiers de Reset (0 hasta 10+ Mítico) -->
  <section class="space-y-4">
    <h2 class="text-lg font-extrabold text-amber-300">{$t('ranks.galleryResetsTitle')}</h2>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {#each RESET_TIERS as tier}
        <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
          <PlayerPlate
            username={$authStore.username}
            level={tier.reset === 0 ? 12 : 75}
            resetCount={tier.reset}
            compact={true}
          />
          <p class="text-xs text-slate-300 leading-relaxed">
            {$t(tier.effectI18nKey)}
          </p>
        </div>
      {/each}
    </div>
  </section>

  <!-- 3. Escalera de Niveles por Ciclo (1 al 100) -->
  <section class="space-y-4">
    <h2 class="text-lg font-extrabold text-amber-300">{$t('ranks.galleryLevelsTitle')}</h2>
    <div class="grid gap-3 md:grid-cols-5">
      {#each LEVEL_TIERS as tier}
        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
          <div class="font-mono text-xs font-bold text-amber-400">
            {$t('progression.levelShort')} {tier.minLevel} – {tier.maxLevel}
          </div>
          <div class="text-base font-black text-white">{$t(tier.titleI18nKey)}</div>
          <p class="text-xs text-slate-400">{$t(tier.perkI18nKey)}</p>
        </div>
      {/each}
    </div>
  </section>

  <!-- 4. Vitrina de Premios del Ranking Diario y Semanal -->
  <section class="space-y-4">
    <div class="space-y-1">
      <h2 class="text-lg font-extrabold text-amber-300">{$t('ranks.galleryRewardsTitle')}</h2>
      <p class="text-xs text-slate-400">{$t('ranks.minMatchesNote')}</p>
    </div>

    <div class="grid gap-5 md:grid-cols-2">
      <!-- Panel Diario -->
      <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
        <h3 class="text-sm font-black uppercase tracking-wider text-sky-300">
          ☀ {$t('ranks.dailyRewardsTitle')}
        </h3>
        <div class="space-y-2">
          {#each DAILY_LEADERBOARD_REWARDS as rule}
            <div class="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs">
              <span class="font-extrabold text-white">
                #{rule.minRank}{rule.maxRank > rule.minRank ? ` – #${rule.maxRank}` : ''}
              </span>
              <div class="flex items-center gap-2">
                <span class="font-mono font-bold text-emerald-300">+{rule.xpBonus} XP</span>
                {#if rule.badgeId}
                  <span class="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    🏅 {$t(`ranks.badge.${rule.badgeId}`)} (24h)
                  </span>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </div>

      <!-- Panel Semanal -->
      <div class="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-5 space-y-3">
        <h3 class="text-sm font-black uppercase tracking-wider text-amber-300">
          👑 {$t('ranks.weeklyRewardsTitle')}
        </h3>
        <div class="space-y-2">
          {#each WEEKLY_LEADERBOARD_REWARDS as rule}
            <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs">
              <span class="font-extrabold text-white">#{rule.minRank}</span>
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-mono font-bold text-emerald-300">+{rule.xpBonus} XP</span>
                {#if rule.boostMultiplier > 1}
                  <span class="rounded-full bg-emerald-500/20 border border-emerald-400/50 px-2 py-0.5 text-[10px] font-black text-emerald-200">
                    ⚡ x{rule.boostMultiplier.toFixed(1)} XP ({rule.boostHours}h)
                  </span>
                {/if}
                {#if rule.badgeId}
                  <span class="rounded-full bg-yellow-500/20 px-2 py-0.5 text-[10px] font-bold text-yellow-200">
                    {rule.badgeId === 'WEEKLY_KING' ? '👑' : '🏅'} {$t(`ranks.badge.${rule.badgeId}`)}
                  </span>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>
  </section>
</div>
