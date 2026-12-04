<script lang="ts">
  // ============================================================================
  // FICHA CIRCULAR 3D CON ANIMACIÓN DE VENTOSA, CERO RETARDO TÁCTIL Y ZERO-LEAK
  // ============================================================================
  import { FRUITS_CLASSIC_DECK } from '@memory-flip-chess/shared';
  import type { TileStatus } from '@memory-flip-chess/shared';

  interface Props {
    slotId: number;
    status: TileStatus;
    itemCode: string | null;
    suctionEffectId?: string;
    disabled?: boolean;
    isShaking?: boolean;
    onFlip: (slotId: number) => void;
  }

  let {
    slotId,
    status,
    itemCode,
    suctionEffectId = 'fx-base',
    disabled = false,
    isShaking = false,
    onFlip
  }: Props = $props();

  const isFlipped = $derived(status === 'REVEALED_TEMP' || status === 'CAPTURED');
  const isCaptured = $derived(status === 'CAPTURED');

  const itemMeta = $derived(
    itemCode ? FRUITS_CLASSIC_DECK.items.find((item) => item.itemCode === itemCode) ?? null : null
  );

  function handleClick() {
    if (disabled || status !== 'HIDDEN') return;
    onFlip(slotId);
  }
</script>

<button
  type="button"
  onclick={handleClick}
  disabled={disabled || status !== 'HIDDEN'}
  aria-label="Tile {slotId + 1}"
  class="touch-tile tile-perspective suction-press {suctionEffectId} relative h-full w-full select-none rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 {status === 'HIDDEN' && !disabled
    ? 'cursor-pointer'
    : 'cursor-default'} {isShaking ? 'animate-mismatch-shake' : ''}"
>
  <!-- Hueco tallado en el tablero visible cuando la ficha fue capturada -->
  <div
    class="pointer-events-none absolute inset-0.5 rounded-full bg-slate-950/90 shadow-inner border border-slate-800/80"
  ></div>

  <div class="tile-inner" class:is-flipped={isFlipped} class:is-captured={isCaptured}>
    <!-- DORSO (ESTADO OCULTO) -->
    <div
      class="tile-face tile-face-back border-2 border-slate-600/80 bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 shadow-md transition-shadow"
    >
      <div
        class="flex h-[70%] w-[70%] items-center justify-center rounded-full border border-slate-500/40 bg-slate-900/50"
      >
        <div class="h-2 w-2 rounded-full bg-amber-400/60"></div>
      </div>
    </div>

    <!-- ANVERSO (ESTADO REVELADO) -->
    <div
      class="tile-face tile-face-front border-2 bg-gradient-to-br from-white to-slate-100 shadow-lg"
      style="border-color: {itemMeta?.accentColor ?? '#cbd5e1'};"
    >
      {#if itemMeta}
        <img
          src={itemMeta.svgAssetPath}
          alt={itemMeta.itemCode}
          draggable="false"
          class="h-[74%] w-[74%] object-contain drop-shadow-sm pointer-events-none"
        />
      {/if}
    </div>
  </div>
</button>
