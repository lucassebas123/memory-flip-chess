<script lang="ts">
  // ============================================================================
  // TABLERO OCTOGONAL CON HUD ARCANO GLASSMORPHISM Y ESCENA 3D REACTIVA A COMBOS
  // ============================================================================
  import { onDestroy, onMount } from 'svelte';
  import { browser } from '$app/environment';
  import { t } from '$lib/i18n';
  import { FRUITS_CLASSIC_DECK, resolvePlayerPresentation } from '@memory-flip-chess/shared';
  import type { EngineEffect, PublicGameState, PublicTile } from '@memory-flip-chess/shared';
  import type { ArcaneTileData } from '$lib/three/ArcaneBoardEngine';
  import ArcaneBoard3D from './ArcaneBoard3D.svelte';
  import Tile3D from './Tile3D.svelte';
  import ScoreTray from './ScoreTray.svelte';
  import SuctionCursor from './SuctionCursor.svelte';
  import MatchEffectsOverlay from './MatchEffectsOverlay.svelte';

  interface Props {
    gameState: PublicGameState;
    lastEffect: EngineEffect | null;
    effectSeq?: number;
    canInteract: boolean;
    onFlipTile: (slotId: number) => void;
  }

  let { gameState, lastEffect, effectSeq = 0, canInteract, onFlipTile }: Props = $props();

  let viewMode = $state<'3d' | '2d'>('3d');

  onMount(() => {
    if (!browser) return;
    const saved = window.localStorage.getItem('mfc_board_view');
    if (saved === '2d' || saved === '3d') {
      viewMode = saved;
    }
  });

  function toggleViewMode() {
    viewMode = viewMode === '3d' ? '2d' : '3d';
    if (browser) {
      window.localStorage.setItem('mfc_board_view', viewMode);
    }
  }

  const deckMetaByCode = new Map(
    FRUITS_CLASSIC_DECK.items.map((item) => [item.itemCode, item] as const)
  );

  const boardRows = $derived.by(() => {
    const grouped = new Map<number, PublicTile[]>();
    for (const tile of gameState.tiles) {
      const existing = grouped.get(tile.row) ?? [];
      existing.push(tile);
      grouped.set(tile.row, existing);
    }
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a - b)
      .map(([, tiles]) => tiles);
  });

  const leftPlayer = $derived(gameState.players.LEFT);
  const rightPlayer = $derived(gameState.players.RIGHT);
  const activePlayer = $derived(gameState.players[gameState.activeSide]);
  const activeCombo = $derived(activePlayer?.currentCombo ?? 0);

  const leftPres = $derived(
    resolvePlayerPresentation(
      leftPlayer?.username ?? 'P1',
      leftPlayer?.resetCount ?? 0,
      leftPlayer?.level ?? 1
    )
  );
  const rightPres = $derived(
    resolvePlayerPresentation(
      rightPlayer?.username ?? 'P2',
      rightPlayer?.resetCount ?? 0,
      rightPlayer?.level ?? 1
    )
  );
  const activePres = $derived(stateActivePres());

  function stateActivePres() {
    return gameState.activeSide === 'LEFT' ? leftPres : rightPres;
  }

  const mismatchedSlots = $derived(
    gameState.phase === 'LOCKED_MEMORIZATION' ? gameState.selectedSlotIds : []
  );

  const canFlipNow = $derived(
    canInteract &&
      (gameState.phase === 'WAITING_FIRST_FLIP' || gameState.phase === 'WAITING_SECOND_FLIP')
  );

  const arcaneTiles = $derived.by<ArcaneTileData[]>(() => {
    const rows = boardRows;
    const totalRows = rows.length;
    const result: ArcaneTileData[] = [];

    for (let r = 0; r < rows.length; r++) {
      const rowTiles = rows[r];
      if (rowTiles === undefined) continue;
      for (let c = 0; c < rowTiles.length; c++) {
        const tile = rowTiles[c];
        if (tile === undefined) continue;
        const meta = tile.itemCode !== null ? deckMetaByCode.get(tile.itemCode) ?? null : null;
        result.push({
          slotId: tile.slotId,
          row: r,
          colInRow: c,
          rowCount: rowTiles.length,
          totalRows,
          status: tile.status,
          itemCode: tile.itemCode,
          svgAssetPath: meta?.svgAssetPath ?? null,
          accentColor: meta?.accentColor ?? '#c6933c',
          isShaking: mismatchedSlots.includes(tile.slotId)
        });
      }
    }
    return result;
  });

  const pairsCapturedTotal = $derived(
    (leftPlayer?.capturedPairs.length ?? 0) + (rightPlayer?.capturedPairs.length ?? 0)
  );
  const pairsRemaining = $derived(Math.max(0, gameState.totalPairs - pairsCapturedTotal));

  let nowTick = $state(Date.now());
  const clockInterval = setInterval(() => {
    nowTick = Date.now();
  }, 80);
  onDestroy(() => clearInterval(clockInterval));

  let lastDeadlineAt = 0;
  let turnDurationSec = $state(10);

  $effect(() => {
    const deadline = gameState.turnDeadlineAt;
    if (typeof deadline === 'number' && deadline !== lastDeadlineAt) {
      lastDeadlineAt = deadline;
      const initial = (deadline - Date.now()) / 1000;
      turnDurationSec = Math.max(1, Math.min(60, initial));
    }
  });

  const remainingSeconds = $derived.by(() => {
    if (!gameState.turnDeadlineAt) return null;
    return Math.max(0, (gameState.turnDeadlineAt - nowTick) / 1000);
  });

  const showTimer = $derived(
    remainingSeconds !== null &&
      (gameState.phase === 'WAITING_FIRST_FLIP' || gameState.phase === 'WAITING_SECOND_FLIP')
  );

  const timerProgressPct = $derived.by(() => {
    if (!showTimer || remainingSeconds === null) return 0;
    return Math.max(0, Math.min(100, (remainingSeconds / Math.max(1, turnDurationSec)) * 100));
  });

  const isLowTime = $derived(showTimer && remainingSeconds !== null && remainingSeconds <= 1.8);
  const maxCols = $derived(gameState.boardSize === 54 ? 9 : 8);
  const isRubyActive = $derived((activePlayer?.resetCount ?? 0) === 7);
  const isFinished = $derived(gameState.phase === "FINISHED");
  const winnerSide = $derived.by<"LEFT" | "RIGHT" | null>(() => {
    if (gameState.phase !== "FINISHED") return null;
    const l = leftPlayer?.capturedPairs.length ?? 0;
    const r = rightPlayer?.capturedPairs.length ?? 0;
    if (l > r) return "LEFT";
    if (r > l) return "RIGHT";
    return null;
  });
</script>

<div class="w-full space-y-3">
  <!-- HUD superior estilo Arcane Glassmorphism 2026 con barra de reloj fluida -->
  <div
    class="relative overflow-hidden rounded-2xl border border-amber-300/25 bg-slate-950/75 px-4 py-3 backdrop-blur-md shadow-[0_12px_35px_rgba(0,0,0,0.45)]"
    style="box-shadow: 0 10px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,240,200,0.12), 0 0 24px {activePres.resetTier.primaryHex}1e;"
  >
    <div class="flex flex-wrap items-center justify-between gap-2.5">
      <div class="flex items-center gap-2.5">
        <span
          class="relative flex h-3 w-3 items-center justify-center"
          aria-hidden="true"
        >
          <span
            class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
            style="background-color: {activePres.resetTier.primaryHex};"
          ></span>
          <span
            class="relative inline-flex h-2.5 w-2.5 rounded-full"
            style="background-color: {activePres.resetTier.primaryHex};"
          ></span>
        </span>

        <span class="text-sm font-extrabold tracking-wide text-amber-50">
          {#if gameState.phase === 'LOCKED_MEMORIZATION'}
            {$t('game.memorize')}
          {:else if gameState.phase === 'PAUSED_DISCONNECT'}
            {$t('game.paused')}
          {:else}
            {$t('game.opponentTurn', { name: activePlayer?.username ?? '' })}
          {/if}
        </span>

        {#if activeCombo >= 2}
          <span
            class="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-500/30 via-yellow-400/25 to-orange-500/30 px-2.5 py-0.5 text-xs font-black tracking-wide text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.45)] animate-pulse"
          >
            ⚡ {$t('game.comboBadge', { count: activeCombo })}
          </span>
        {/if}
      </div>

      <div class="flex items-center gap-2.5 text-xs font-semibold text-slate-200">
        {#if lastEffect?.type === 'PAIR_MATCHED' && lastEffect.stolenFromOpponent}
          <span class="rounded-md border border-rose-400/40 bg-rose-500/20 px-2 py-0.5 font-bold text-rose-200">
            {$t('game.stolenAlert')}
          </span>
        {:else if lastEffect?.type === 'TURN_TIMED_OUT'}
          <span class="rounded-md border border-orange-400/40 bg-orange-500/20 px-2 py-0.5 font-bold text-orange-200">
            {$t('game.timeoutAlert')}
          </span>
        {/if}

        {#if showTimer && remainingSeconds !== null}
          <span
            class="rounded-lg border px-2 py-0.5 font-mono text-sm font-black transition-colors {isLowTime
              ? 'border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse'
              : 'border-amber-300/45 bg-amber-500/15 text-amber-200'}"
          >
            ⏱ {remainingSeconds.toFixed(1)}s
          </span>
        {/if}

        <span class="rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-0.5 font-mono text-slate-300">
          {$t('game.pairsLeft', { count: pairsRemaining })}
        </span>

        <button
          type="button"
          onclick={toggleViewMode}
          class="rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-wide transition-all {viewMode === '3d'
            ? 'border-amber-300/60 bg-gradient-to-r from-amber-500/20 to-sky-500/20 text-amber-100 hover:brightness-110'
            : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'}"
          title="Cambiar entre tablero 3D Arcano y vista 2D clásica"
        >
          {viewMode === '3d' ? '✨ 3D Arcano' : '⊞ 2D Clásico'}
        </button>
      </div>
    </div>

    <!-- Barra de progreso de tiempo integrada al borde inferior del HUD -->
    {#if showTimer}
      <div class="absolute inset-x-0 bottom-0 h-1 bg-slate-900/90">
        <div
          class="h-full transition-[width] duration-75 ease-linear"
          style="width: {timerProgressPct}%; background: {isLowTime
            ? 'linear-gradient(90deg, #fb7185, #f43f5e)'
            : `linear-gradient(90deg, ${activePres.resetTier.primaryHex}, #fbbf24)`};"
        ></div>
      </div>
    {/if}
  </div>

  <!-- Mesa principal: Ranura Izquierda + Tablero Octogonal Central + Ranura Derecha -->
  <div class="grid grid-cols-1 lg:grid-cols-[96px_1fr_96px] gap-3 items-center">
    <ScoreTray
      side="LEFT"
      capturedPairs={leftPlayer?.capturedPairs ?? []}
      maxPairs={gameState.totalPairs}
      accentHex={leftPres.resetTier.primaryHex}
      isActive={stateActivePres() === leftPres}
    />

    {#if viewMode === '3d'}
      <!-- Escenario 3D Arcano con marco rúnico y VFX de energía -->
      <div
        class="relative mx-auto w-full max-w-[680px] aspect-[5/4] min-h-[370px] sm:min-h-[460px] rounded-[1.4rem] border border-amber-300/35 shadow-2xl overflow-hidden transition-shadow duration-300 {isRubyActive
          ? 'board-ruby-active'
          : ''}"
        style="box-shadow: 0 26px 60px rgba(0,0,0,0.65), 0 0 {activeCombo >= 2 ? 46 : 30}px {activePres.resetTier.primaryHex}{activeCombo >= 2 ? '48' : '26'};"
      >
        <!-- Esquinas ornamentales doradas sutiles sin bloquear clics -->
        <div class="pointer-events-none absolute inset-2 z-10 rounded-[1.05rem] border border-amber-200/15"></div>

        <MatchEffectsOverlay
          {lastEffect}
          {effectSeq}
          resetColorHex={activePres.resetTier.primaryHex}
          resetCount={activePlayer?.resetCount ?? 0}
        />

        <ArcaneBoard3D
          tiles={arcaneTiles}
          activeSide={gameState.activeSide}
          leftColorHex={leftPres.resetTier.primaryHex}
          rightColorHex={rightPres.resetTier.primaryHex}
          leftName={leftPlayer?.username ?? "P1"}
          rightName={rightPlayer?.username ?? "P2"}
          leftResetCount={leftPlayer?.resetCount ?? 0}
          rightResetCount={rightPlayer?.resetCount ?? 0}
          {activeCombo}
          {isFinished}
          {winnerSide}
          canInteract={canFlipNow}
          onTileClick={onFlipTile}
        />
      </div>
    {:else}
      <!-- Vista 2D clásica optimizada -->
      <div class="mx-auto w-full max-w-[540px]">
        <div
          class="board-shell relative mx-auto aspect-square w-full bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 p-3 sm:p-5 shadow-2xl border border-slate-700/80 {isRubyActive
            ? 'board-ruby-active'
            : ''}"
          style="box-shadow: inset 0 0 40px rgba(0,0,0,0.65), 0 0 28px {activePres.resetTier.primaryHex}28;"
        >
          <MatchEffectsOverlay
            {lastEffect}
            {effectSeq}
            resetColorHex={activePres.resetTier.primaryHex}
            resetCount={activePlayer?.resetCount ?? 0}
          />

          <SuctionCursor colorHex={activePres.resetTier.primaryHex} active={canInteract}>
            <div class="flex h-full w-full flex-col items-center justify-center gap-1 sm:gap-1.5">
              {#each boardRows as rowTiles, rowIdx (rowIdx)}
                <div class="flex w-full items-center justify-center gap-1 sm:gap-1.5">
                  {#each rowTiles as tile (tile.slotId)}
                    <div
                      class="aspect-square"
                      style="width: calc((100% - {(maxCols - 1) * 6}px) / {maxCols});"
                    >
                      <Tile3D
                        slotId={tile.slotId}
                        status={tile.status}
                        itemCode={tile.itemCode}
                        suctionEffectId={activePres.resetTier.suctionEffectId}
                        isShaking={mismatchedSlots.includes(tile.slotId)}
                        disabled={!canFlipNow}
                        onFlip={onFlipTile}
                      />
                    </div>
                  {/each}
                </div>
              {/each}
            </div>
          </SuctionCursor>
        </div>
      </div>
    {/if}

    <ScoreTray
      side="RIGHT"
      capturedPairs={rightPlayer?.capturedPairs ?? []}
      maxPairs={gameState.totalPairs}
      accentHex={rightPres.resetTier.primaryHex}
      isActive={stateActivePres() === rightPres}
    />
  </div>
</div>
