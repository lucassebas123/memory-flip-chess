<script lang="ts">
  // ============================================================================
  // RANURA LATERAL ARCANA DE PUNTOS (GLASSMORPHISM + DEPÓSITO DE MEDALLONES)
  // Apila visualmente cada par acertado con brillo metálico y barra de avance.
  // ============================================================================
  import { t } from '$lib/i18n';
  import { FRUITS_CLASSIC_DECK } from '@memory-flip-chess/shared';
  import type { PlayerSide } from '@memory-flip-chess/shared';

  interface Props {
    side: PlayerSide;
    capturedPairs: string[];
    maxPairs: number;
    accentHex: string;
    isActive: boolean;
  }

  let { side, capturedPairs, maxPairs, accentHex, isActive }: Props = $props();

  const progressPct = $derived(
    maxPairs > 0 ? Math.min(100, Math.round((capturedPairs.length / maxPairs) * 100)) : 0
  );

  function getItemColor(itemCode: string): string {
    return FRUITS_CLASSIC_DECK.items.find((i) => i.itemCode === itemCode)?.accentColor ?? '#f59e0b';
  }
</script>

<aside
  class="relative flex flex-row lg:flex-col items-center justify-between gap-2.5 overflow-hidden rounded-2xl border bg-slate-950/75 p-2.5 backdrop-blur-md transition-all duration-300 {isActive
    ? 'border-amber-300/65'
    : 'border-slate-800/90 opacity-85'}"
  style={isActive
    ? `box-shadow: 0 12px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,240,200,0.14), 0 0 24px ${accentHex}2e;`
    : 'box-shadow: 0 8px 20px rgba(0,0,0,0.35);'}
>
  <div class="text-center min-w-[60px]">
    <div class="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-100/70">
      {#if isActive}
        <span
          class="h-1.5 w-1.5 rounded-full animate-pulse"
          style="background-color: {accentHex};"
        ></span>
      {/if}
      <span>{side === 'LEFT' ? $t('game.leftTray') : $t('game.rightTray')}</span>
    </div>

    <div class="font-mono text-xl font-black leading-tight" style="color: {accentHex};">
      {capturedPairs.length}
      <span class="text-xs font-semibold text-slate-500">/{maxPairs}</span>
    </div>

    <div class="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-900">
      <div
        class="h-full rounded-full transition-all duration-300"
        style="width: {progressPct}%; background: linear-gradient(90deg, {accentHex}, #fde68a);"
      ></div>
    </div>
  </div>

  <div
    class="flex flex-1 flex-row lg:flex-col-reverse items-center justify-start gap-1 overflow-hidden rounded-xl border border-amber-200/10 bg-slate-950/90 p-1.5 shadow-inner min-h-[28px] lg:min-h-[300px] lg:w-11 w-full"
  >
    {#each capturedPairs as itemCode, idx (idx)}
      {@const chipColor = getItemColor(itemCode)}
      <div
        class="h-4 w-2.5 lg:h-2.5 lg:w-7 shrink-0 rounded-full border border-white/25 transition-all duration-300"
        style="background: linear-gradient(135deg, {chipColor}, #fef08a); box-shadow: 0 0 8px {chipColor}88;"
        title={itemCode}
      ></div>
    {/each}
  </div>
</aside>
