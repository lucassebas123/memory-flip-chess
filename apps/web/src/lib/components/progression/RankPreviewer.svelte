<script lang="ts">
  // ============================================================================
  // PREVISUALIZADOR INTERACTIVO DE RANGOS CON PRUEBA DE VENTOSA Y AUDIO MÍTICO
  // ============================================================================
  import { t } from '$lib/i18n';
  import { authStore } from '$lib/stores/authStore';
  import { soundManager } from '$lib/audio/soundManager';
  import { RESET_TIERS, resolvePlayerPresentation } from '@memory-flip-chess/shared';
  import PlayerPlate from './PlayerPlate.svelte';
  import Tile3D from '../game/Tile3D.svelte';

  let simulatedReset = $state($authStore.resetCount);
  let simulatedLevel = $state($authStore.level);
  let sampleFlipped = $state(false);
  let simulatedBadge = $state<string | null>(null);

  const previewPresentation = $derived(
    resolvePlayerPresentation($authStore.username, simulatedReset, simulatedLevel)
  );

  const currentTotalLevels = $derived($authStore.resetCount * 100 + $authStore.level);
  const targetTotalLevels = $derived(simulatedReset * 100 + simulatedLevel);
  const levelDiff = $derived(targetTotalLevels - currentTotalLevels);

  function triggerSampleSuction() {
    sampleFlipped = !sampleFlipped;
    soundManager.play(sampleFlipped ? 'suction' : 'flip');
  }

  function triggerSampleMatchSound() {
    soundManager.playMatchFeedback(simulatedReset, simulatedReset >= 5 ? 2 : 1, false);
  }
</script>

<section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6 shadow-xl">
  <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
    <h2 class="text-lg font-extrabold text-slate-100">{$t('ranks.previewTitle')}</h2>
    <div class="flex flex-wrap gap-1.5 text-xs">
      <button
        type="button"
        onclick={() => (simulatedBadge = simulatedBadge === 'DAILY_CHAMP' ? null : 'DAILY_CHAMP')}
        class="rounded-full border px-2.5 py-1 font-semibold transition-colors {simulatedBadge === 'DAILY_CHAMP'
          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
          : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500'}"
      >
        🏅 {$t('ranks.badge.DAILY_CHAMP')}
      </button>
      <button
        type="button"
        onclick={() => (simulatedBadge = simulatedBadge === 'WEEKLY_KING' ? null : 'WEEKLY_KING')}
        class="rounded-full border px-2.5 py-1 font-semibold transition-colors {simulatedBadge === 'WEEKLY_KING'
          ? 'border-yellow-400 bg-yellow-500/20 text-yellow-200'
          : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500'}"
      >
        👑 {$t('ranks.badge.WEEKLY_KING')}
      </button>
    </div>
  </div>

  <div class="grid gap-5 md:grid-cols-[1fr_auto] items-center">
    <div>
      <PlayerPlate
        username={$authStore.username}
        level={simulatedLevel}
        resetCount={simulatedReset}
        activeBadge={simulatedBadge}
        xpBoostMultiplier={simulatedBadge === 'WEEKLY_KING' ? 2.0 : 1.0}
        showXpBar={true}
        currentXp={simulatedLevel === 100 ? 1585 : 120}
        isActiveTurn={true}
      />

      <div class="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-1">
        <p class="text-slate-200">
          <strong style="color: {previewPresentation.resetTier.primaryHex};">
            {$t(previewPresentation.resetTier.nameI18nKey)}:
          </strong>
          {$t(previewPresentation.resetTier.effectI18nKey)}
        </p>
        <p class="text-slate-400">
          {#if levelDiff === 0}
            {$t('ranks.distanceSame')}
          {:else if levelDiff > 0}
            {$t('ranks.distanceAhead', {
              curReset: $authStore.resetCount,
              curLevel: $authStore.level,
              diff: levelDiff
            })}
          {:else}
            {$t('ranks.distanceBehind', {
              curReset: $authStore.resetCount,
              curLevel: $authStore.level
            })}
          {/if}
        </p>
      </div>
    </div>

    <div class="flex flex-col items-center gap-2 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
      <div class="h-20 w-20">
        <Tile3D
          slotId={0}
          status={sampleFlipped ? 'REVEALED_TEMP' : 'HIDDEN'}
          itemCode={sampleFlipped ? 'strawberry' : null}
          suctionEffectId={previewPresentation.resetTier.suctionEffectId}
          disabled={false}
          onFlip={triggerSampleSuction}
        />
      </div>
      <div class="flex flex-col gap-1.5 w-full">
        <button
          type="button"
          onclick={triggerSampleSuction}
          class="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-bold text-slate-100 hover:bg-slate-700 transition-colors"
        >
          {$t('ranks.testSuctionBtn')}
        </button>
        <button
          type="button"
          onclick={triggerSampleMatchSound}
          class="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20 transition-colors"
        >
          🔊 {$t('ranks.testMatchSound')}
        </button>
      </div>
      <span class="max-w-[165px] text-center text-[10px] text-slate-400">
        {$t('ranks.testSuctionHint')}
      </span>
    </div>
  </div>

  <div class="mt-6 space-y-4">
    <div>
      <div class="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
        {$t('ranks.selectReset')}
      </div>
      <div class="flex flex-wrap gap-1.5">
        {#each RESET_TIERS as tier}
          <button
            type="button"
            onclick={() => (simulatedReset = tier.reset)}
            class="rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-all {simulatedReset === tier.reset
              ? 'scale-105 ring-2 ring-white/80'
              : 'opacity-75 hover:opacity-100'} {tier.badgeClasses}"
          >
            {tier.reset === 0 ? '0' : `[ ${tier.reset}${tier.reset === 10 ? '+' : ''} ]`} {$t(tier.nameI18nKey)}
          </button>
        {/each}
      </div>
    </div>

    <div>
      <div class="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-300">
        <span class="uppercase tracking-wider text-slate-400">{$t('ranks.selectLevel')}</span>
        <span class="font-mono text-amber-300">
          {$t('progression.levelShort')} {simulatedLevel} · {$t(previewPresentation.levelTier.titleI18nKey)}
        </span>
      </div>
      <input
        type="range"
        min="1"
        max="100"
        bind:value={simulatedLevel}
        class="w-full accent-amber-400 cursor-pointer"
      />
      <div class="mt-1 flex justify-between text-[10px] font-mono text-slate-500">
        <span>1</span>
        <span>20</span>
        <span>40</span>
        <span>60</span>
        <span>80</span>
        <span>100 ★</span>
      </div>
    </div>
  </div>
</section>
