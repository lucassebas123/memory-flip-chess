<script lang="ts">
  // ============================================================================
  // RANURA LATERAL DE PUNTOS (DEPÓSITO FÍSICO DE FICHAS CAPTUDADAS DE CANTO)
  // Apila visualmente cada par acertado como disco de canto con su color de acento.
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

  function getItemColor(itemCode: string): string {
    return FRUITS_CLASSIC_DECK.items.find((i) => i.itemCode === itemCode)?.accentColor ?? '#f59e0b';
  }
</script>

<aside
  class="flex flex-row lg:flex-col items-center justify-between gap-2 rounded-2xl border bg-slate-900/85 p-2.5 transition-all duration-300 {isActive
    ? 'border-amber-400/70 shadow-lg shadow-amber-500/10'
    : 'border-slate-800'}"
>
  <div class="text-center">
    <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
      {side === 'LEFT' ? $t('game.leftTray') : $t('game.rightTray')}
    </div>
    <div class="font-mono text-xl font-black" style="color: {accentHex};">
      {capturedPairs.length}
      <span class="text-xs font-semibold text-slate-500">/ {maxPairs}</span>
    </div>
  </div>

  <!-- Canaleta física donde se apilan las fichas de canto -->
  <div
    class="flex flex-1 flex-row lg:flex-col-reverse items-center justify-start gap-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/90 p-1.5 min-h-[28px] lg:min-h-[300px] lg:w-10 w-full"
  >
    {#each capturedPairs as itemCode, idx (idx)}
      <div
        class="h-4 w-2 lg:h-2 lg:w-7 shrink-0 rounded-full shadow-sm transition-all"
        style="background-color: {getItemColor(itemCode)};"
        title={itemCode}
      ></div>
    {/each}
  </div>
</aside>
