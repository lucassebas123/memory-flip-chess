<script lang="ts">
  // ============================================================================
  // PLACA VISUAL DE JUGADOR (NIVEL 1..100 + RESET 0..10+ + INSIGNIAS DE RANKING)
  // Componente reutilizable en salas de partida, rankings, perfil y previsualizador.
  // ============================================================================
  import { t } from '$lib/i18n';
  import {
    getXpRequiredForNextLevel,
    resolvePlayerPresentation
  } from '@memory-flip-chess/shared';

  interface Props {
    username: string;
    level: number;
    resetCount: number;
    currentXp?: number;
    activeBadge?: string | null;
    isActiveTurn?: boolean;
    showXpBar?: boolean;
    compact?: boolean;
    xpBoostMultiplier?: number;
  }

  let {
    username,
    level,
    resetCount,
    currentXp = 0,
    activeBadge = null,
    isActiveTurn = false,
    showXpBar = false,
    compact = false,
    xpBoostMultiplier = 1.0
  }: Props = $props();

  const presentation = $derived(resolvePlayerPresentation(username, resetCount, level));
  const xpRequired = $derived(getXpRequiredForNextLevel(presentation.level));
  const xpPercent = $derived(
    presentation.level >= 100 ? 100 : Math.min(100, Math.round((currentXp / xpRequired) * 100))
  );

  // Estilos del marco del avatar según los 5 rangos de nivel (1-20, 21-40, 41-60, 61-80, 81-100)
  const avatarFrameClass = $derived.by(() => {
    switch (presentation.levelTier.frameVariant) {
      case 'crowned':
        return 'ring-2 ring-amber-400 shadow-lg shadow-amber-500/30';
      case 'metallic':
        return 'ring-2 ring-slate-300 ring-offset-2 ring-offset-slate-950';
      case 'geometric':
        return 'rotate-3 rounded-lg ring-2 ring-sky-400/70';
      case 'notched':
        return 'ring-2 ring-slate-500 border-dashed';
      default:
        return 'ring-1 ring-slate-600';
    }
  });
</script>

<div
  class="relative rounded-2xl border transition-all duration-300 {presentation.resetTier.plateClasses} {compact
    ? 'p-2.5'
    : 'p-3.5'} {isActiveTurn ? 'ring-2 ring-amber-400/80 shadow-lg shadow-amber-500/15' : ''}"
>
  <!-- Corona superior exclusiva de Gran Maestro (Nivel 81..100) -->
  {#if presentation.levelTier.frameVariant === 'crowned'}
    <div
      class="pointer-events-none absolute -top-2.5 left-4 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950 shadow"
    >
      ♛ {$t(presentation.levelTier.titleI18nKey)}
    </div>
  {/if}

  <div class="flex items-center gap-3">
    <!-- Avatar con inicial y marco dependiente del rango de nivel -->
    <div
      class="relative flex shrink-0 items-center justify-center rounded-xl bg-slate-950/90 font-black text-slate-100 {compact
        ? 'h-10 w-10 text-sm'
        : 'h-12 w-12 text-lg'} {avatarFrameClass}"
      style="border-color: {presentation.resetTier.primaryHex};"
    >
      <span>{presentation.username.slice(0, 2).toUpperCase()}</span>
      {#if presentation.canTriggerReset}
        <span
          class="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-slate-950 animate-pulse"
          title={$t('progression.readyToReset')}
        >
          ★
        </span>
      {/if}
    </div>

    <!-- Datos de nombre, insignia de Reset y subtítulo de rango -->
    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center gap-1.5">
        {#if presentation.resetTag}
          <span
            class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-black leading-none {presentation.resetTier.badgeClasses}"
          >
            {presentation.resetTag}
            {#if presentation.mythicStars > 0}
              <span>{'★'.repeat(Math.min(presentation.mythicStars, 5))}</span>
            {/if}
          </span>
        {/if}

        <span class="truncate font-extrabold {compact ? 'text-sm' : 'text-base'} {presentation.resetTier.nameTextClasses}">
          {presentation.username}
        </span>

        {#if activeBadge}
          <span
            class="rounded-full bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-bold text-amber-300"
          >
            {activeBadge === 'WEEKLY_KING' ? '👑' : '🏅'} {$t(`ranks.badge.${activeBadge}`)}
          </span>
        {/if}

        {#if xpBoostMultiplier > 1}
          <span
            class="rounded-full bg-emerald-500/20 border border-emerald-400/50 px-2 py-0.5 text-[10px] font-black text-emerald-300"
          >
            ⚡ x{xpBoostMultiplier.toFixed(1)} XP
          </span>
        {/if}
      </div>

      <div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
        <span class="font-bold" style="color: {presentation.resetTier.primaryHex};">
          {$t(presentation.resetTier.nameI18nKey)}
        </span>
        <span class="text-slate-600">·</span>
        <span>{$t(presentation.levelTier.titleI18nKey)}</span>
        <span class="text-slate-600">·</span>
        <span class="font-mono font-bold text-slate-100">
          {$t('progression.levelShort')} {presentation.level}
        </span>
      </div>
    </div>
  </div>

  <!-- Barra de progreso de XP con muescas visuales a partir de Avanzado (Nivel 21+) -->
  {#if showXpBar}
    <div class="mt-3">
      <div class="mb-1 flex items-center justify-between text-[11px] text-slate-400">
        <span>
          {#if presentation.canTriggerReset}
            <strong class="text-amber-300">{$t('progression.readyToReset')}</strong>
          {:else}
            {$t('progression.xpRemaining', { current: currentXp, required: xpRequired })}
          {/if}
        </span>
        <span class="font-mono">{xpPercent}%</span>
      </div>
      <div
        class="relative h-2 w-full overflow-hidden rounded-full bg-slate-950/90 border border-slate-800"
      >
        <div
          class="h-full rounded-full transition-all duration-500"
          style="width: {xpPercent}%; background-color: {presentation.resetTier.primaryHex};"
        ></div>
        {#if presentation.levelTier.frameVariant !== 'simple'}
          <!-- Muescas de precisión en la barra desbloqueadas desde Nivel 21 -->
          <div class="pointer-events-none absolute inset-0 flex justify-evenly">
            <span class="h-full w-px bg-slate-950/60"></span>
            <span class="h-full w-px bg-slate-950/60"></span>
            <span class="h-full w-px bg-slate-950/60"></span>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>
