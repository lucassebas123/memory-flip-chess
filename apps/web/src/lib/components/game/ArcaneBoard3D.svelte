<script lang="ts">
  import { onMount } from 'svelte';
  import type {
    ArcaneBoardEngine,
    ArcaneTileData,
    TurnSide3D
  } from '$lib/three/ArcaneBoardEngine';

  interface Props {
    tiles: ArcaneTileData[];
    activeSide: TurnSide3D;
    leftColorHex: string;
    rightColorHex: string;
    leftName: string;
    rightName: string;
    leftResetCount: number;
    rightResetCount: number;
    activeCombo?: number;
    isFinished?: boolean;
    winnerSide?: TurnSide3D | null;
    canInteract: boolean;
    onTileClick: (slotId: number) => void;
  }

  let {
    tiles,
    activeSide,
    leftColorHex,
    rightColorHex,
    leftName,
    rightName,
    leftResetCount,
    rightResetCount,
    activeCombo = 0,
    isFinished = false,
    winnerSide = null,
    canInteract,
    onTileClick
  }: Props = $props();

  let containerEl = $state<HTMLDivElement | null>(null);
  let engine = $state<ArcaneBoardEngine | null>(null);
  let loadError = $state<string | null>(null);

  onMount(() => {
    const abortController = new AbortController();
    let instance: ArcaneBoardEngine | null = null;

    void (async () => {
      try {
        const mod = await import('$lib/three/ArcaneBoardEngine');
        if (abortController.signal.aborted || containerEl === null) return;

        instance = new mod.ArcaneBoardEngine(containerEl, {
          onTileClick: (slotId) => onTileClick(slotId)
        });
        engine = instance;
      } catch (err) {
        loadError = err instanceof Error ? err.message : 'No se pudo iniciar WebGL';
      }
    })();

    return () => {
      abortController.abort();
      instance?.dispose();
      engine = null;
    };
  });

  $effect(() => {
    if (engine !== null) {
      engine.syncState({
        tiles,
        activeSide,
        leftColorHex,
        rightColorHex,
        leftName,
        rightName,
        leftResetCount,
        rightResetCount,
        activeCombo,
        isFinished,
        winnerSide,
        canInteract
      });
    }
  });
</script>

<div class="arcane-stage">
  <div class="arcane-canvas-host" bind:this={containerEl}></div>

  {#if engine === null && loadError === null}
    <div class="arcane-overlay">
      <span class="arcane-spinner"></span>
      <span>Invocando tablero 3D arcano...</span>
    </div>
  {:else if loadError !== null}
    <div class="arcane-overlay error">
      <span>WebGL no disponible: {loadError}</span>
    </div>
  {/if}
</div>

<style>
  .arcane-stage {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 360px;
    border-radius: 1.25rem;
    overflow: hidden;
    background: radial-gradient(circle at 50% 42%, #1d2642 0%, #0d1222 68%, #070a14 100%);
  }

  .arcane-canvas-host {
    width: 100%;
    height: 100%;
  }

  .arcane-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    color: #f6e7c1;
    font-weight: 600;
    font-size: 0.9rem;
    background: rgba(9, 13, 26, 0.72);
    backdrop-filter: blur(6px);
  }

  .arcane-overlay.error {
    color: #fda4af;
  }

  .arcane-spinner {
    width: 28px;
    height: 28px;
    border-radius: 999px;
    border: 3px solid rgba(246, 201, 94, 0.25);
    border-top-color: #f6c95e;
    animation: arcane-spin 0.8s linear infinite;
  }

  @keyframes arcane-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
