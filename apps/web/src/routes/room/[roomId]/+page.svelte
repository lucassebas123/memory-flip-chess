<script lang="ts">
  // ============================================================================
  // SALA ACTIVA DE PARTIDA CON SINCRONIZACIÓN DE AUDIO HOWLER.JS Y PARTÍCULAS
  // ============================================================================
  import { onDestroy, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { t } from '$lib/i18n';
  import { authStore } from '$lib/stores/authStore';
  import { gameStore } from '$lib/stores/gameStore';
  import { settingsStore } from '$lib/stores/settingsStore';
  import { soundManager } from '$lib/audio/soundManager';
  import type { BoardSize, GameMode } from '@memory-flip-chess/shared';
  import OctagonalBoard from '$lib/components/game/OctagonalBoard.svelte';
  import PlayerPlate from '$lib/components/progression/PlayerPlate.svelte';

  const roomId = $derived($page.params.roomId ?? 'local-room');
  const isOnlineRoom = $derived(!roomId.startsWith('local-'));

  let inviteCopied = $state(false);
  let nowTick = $state(Date.now());
  let lastAudioSeq = 0;

  const clockInterval = setInterval(() => {
    nowTick = Date.now();
  }, 500);

  onMount(() => {
    soundManager.init();

    if (isOnlineRoom) {
      const modeParam = $page.url.searchParams.get('mode') as GameMode | null;
      const sizeParam = Number($page.url.searchParams.get('size'));
      const validMode: GameMode | undefined =
        modeParam === 'CLASSIC' || modeParam === 'BLITZ' || modeParam === 'CHAIN'
          ? modeParam
          : undefined;
      const validSize: BoardSize | undefined =
        sizeParam === 52 || sizeParam === 54 ? sizeParam : undefined;

      gameStore.connectOnlineRoom({
        roomId,
        profile: $authStore,
        initialConfig:
          validMode && validSize ? { mode: validMode, boardSize: validSize } : undefined
      });
    } else if (!$gameStore.publicState) {
      gameStore.startLocalMatch({
        roomId,
        sessionKind: 'LOCAL_BOT',
        mode: $settingsStore.preferredMode,
        boardSize: $settingsStore.preferredBoardSize,
        botDifficulty: $settingsStore.preferredBotDifficulty,
        profile: $authStore
      });
    }
  });

  onDestroy(() => {
    clearInterval(clockInterval);
    gameStore.leaveRoom();
  });

  const gameState = $derived($gameStore.publicState);
  const mySide = $derived($gameStore.localSide);
  const mySlot = $derived(gameState && mySide ? gameState.players[mySide] : null);

  // Dispara el efecto sonoro y háptico exacto ante cada evento del motor (local u online)
  $effect(() => {
    const seq = $gameStore.effectSeq;
    const effect = $gameStore.lastEffect;
    const current = $gameStore.publicState;
    if (seq === 0 || seq === lastAudioSeq || !effect || !current) return;
    lastAudioSeq = seq;

    switch (effect.type) {
      case 'TILE_REVEALED':
        soundManager.play('suction');
        soundManager.vibrate(10);
        break;
      case 'PAIR_MATCHED': {
        const actingReset = current.players[effect.bySide]?.resetCount ?? 0;
        soundManager.playMatchFeedback(actingReset, effect.comboStreak, effect.stolenFromOpponent);
        break;
      }
      case 'PAIR_MISMATCHED':
        soundManager.play('mismatch');
        soundManager.vibrate([15, 25, 15]);
        break;
      case 'TILES_HIDDEN':
        soundManager.play('flip');
        break;
      case 'TURN_TIMED_OUT':
        soundManager.play('timeout');
        soundManager.vibrate([30, 20, 30]);
        break;
      case 'MATCH_FINISHED':
        soundManager.play('victory');
        soundManager.vibrate([40, 25, 60]);
        break;
    }
  });

  const canInteract = $derived.by(() => {
    if (!gameState) return false;
    if ($gameStore.sessionKind === 'LOCAL_PVP') return true;
    if ($gameStore.sessionKind === 'ONLINE') {
      return mySide !== null && gameState.activeSide === mySide;
    }
    return gameState.activeSide === 'LEFT';
  });

  const winnerName = $derived.by(() => {
    if (!gameState || !gameState.winnerSide) return '';
    return gameState.players[gameState.winnerSide]?.username ?? '';
  });

  const disconnectSecondsLeft = $derived.by(() => {
    if (!gameState?.disconnectDeadlineAt) return 0;
    return Math.max(0, Math.ceil((gameState.disconnectDeadlineAt - nowTick) / 1000));
  });

  const onlineModes: readonly GameMode[] = ['CLASSIC', 'BLITZ', 'CHAIN'];

  async function copyInviteLink() {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/room/${roomId.toUpperCase()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      inviteCopied = true;
      setTimeout(() => {
        inviteCopied = false;
      }, 2200);
    } catch {
      // Silenciar si el portapapeles no está disponible
    }
  }

  function exitRoom() {
    gameStore.leaveRoom();
    goto('/');
  }
</script>

{#if isOnlineRoom}
  <div class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-2 text-xs">
    <div class="flex items-center gap-2.5">
      <span
        class="h-2.5 w-2.5 rounded-full {$gameStore.connectionStatus === 'CONNECTED'
          ? 'bg-emerald-400'
          : $gameStore.connectionStatus === 'CONNECTING' || $gameStore.connectionStatus === 'RECONNECTING'
            ? 'bg-amber-400 animate-pulse'
            : 'bg-rose-500'}"
      ></span>
      <span class="font-bold text-slate-200">
        {#if $gameStore.connectionStatus === 'CONNECTED'}
          {$t('online.connected')}
        {:else if $gameStore.connectionStatus === 'RECONNECTING'}
          {$t('online.reconnecting')}
        {:else if $gameStore.connectionStatus === 'CONNECTING'}
          {$t('online.connecting')}
        {:else}
          {$t('online.disconnected')}
        {/if}
      </span>
      {#if $gameStore.latencyMs !== null}
        <span class="font-mono text-slate-400">({$gameStore.latencyMs} ms)</span>
      {/if}
    </div>

    <div class="flex items-center gap-2">
      <span class="text-slate-400">{$t('online.roomCode')}:</span>
      <span class="rounded-md bg-slate-950 px-2 py-0.5 font-mono font-black tracking-widest text-amber-300">
        {roomId.toUpperCase()}
      </span>
      <button
        type="button"
        onclick={copyInviteLink}
        class="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 font-bold text-sky-200 hover:bg-sky-500/25 transition-colors"
      >
        {inviteCopied ? $t('online.inviteCopied') : $t('online.copyInvite')}
      </button>
    </div>
  </div>
{/if}

{#if $gameStore.serverError}
  <div class="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200">
    {$gameStore.serverError}
  </div>
{/if}

{#if isOnlineRoom && mySide === null && gameState}
  <div class="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-200">
    {$t('online.spectatorBanner')}
  </div>
{/if}

{#if !gameState}
  <div class="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-3xl border border-slate-800 bg-slate-900/60 p-8 text-center">
    <div class="h-8 w-8 rounded-full border-2 border-amber-400 border-t-transparent animate-spin"></div>
    <p class="text-sm font-bold text-slate-300">{$t('online.connecting')}</p>
  </div>
{:else if gameState.phase === 'LOBBY'}
  <div class="mx-auto max-w-3xl space-y-5">
    <div class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-5 shadow-xl">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-xl font-black text-white">{$t('online.lobbyTitle')}</h1>
          <p class="text-xs text-slate-400">{$t('online.startHint')}</p>
        </div>
        <button
          type="button"
          onclick={copyInviteLink}
          class="rounded-xl bg-sky-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-sky-400 transition-colors"
        >
          🔗 {inviteCopied ? $t('online.inviteCopied') : $t('online.copyInvite')}
        </button>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        {#each ['LEFT', 'RIGHT'] as sideKey}
          {@const side = sideKey as 'LEFT' | 'RIGHT'}
          {@const slot = gameState.players[side]}
          <div class="space-y-2 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div class="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>{side === 'LEFT' ? $t('game.leftTray') : $t('game.rightTray')}</span>
              {#if slot}
                <span class={slot.isReady ? 'text-emerald-400' : 'text-amber-300'}>
                  {slot.isReady ? `✓ ${$t('online.statusReady')}` : $t('online.statusWaiting')}
                </span>
              {/if}
            </div>

            {#if slot}
              <PlayerPlate
                username={slot.username}
                level={slot.level}
                resetCount={slot.resetCount}
                activeBadge={slot.activeBadge}
                compact={true}
              />
            {:else}
              <div class="flex h-20 items-center justify-center rounded-xl border border-dashed border-slate-700 text-xs text-slate-500">
                {$t('online.waitingOpponent')}
              </div>
            {/if}
          </div>
        {/each}
      </div>

      {#if mySide !== null}
        <div class="grid gap-4 sm:grid-cols-2 border-t border-slate-800 pt-4">
          <div>
            <div class="mb-2 text-xs font-bold text-slate-400">{$t('home.modeLabel')}</div>
            <div class="flex flex-wrap gap-1.5">
              {#each onlineModes as mode}
                <button
                  type="button"
                  onclick={() => gameStore.configureOnlineRoom({ mode, boardSize: gameState.boardSize })}
                  class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {gameState.mode === mode
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'}"
                >
                  {$t(`mode.${mode}`)}
                </button>
              {/each}
            </div>
          </div>

          <div>
            <div class="mb-2 text-xs font-bold text-slate-400">{$t('home.boardSizeLabel')}</div>
            <div class="flex gap-1.5">
              {#each [52, 54] as size}
                {@const boardSize = size as BoardSize}
                <button
                  type="button"
                  onclick={() => gameStore.configureOnlineRoom({ mode: gameState.mode, boardSize })}
                  class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {gameState.boardSize === boardSize
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'}"
                >
                  {boardSize} ({boardSize / 2} {$t('game.pairsUnit')})
                </button>
              {/each}
            </div>
          </div>
        </div>

        <div class="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onclick={() => gameStore.setOnlineReady(!(mySlot?.isReady ?? false))}
            class="flex-1 rounded-2xl py-3.5 text-sm font-black transition-all {mySlot?.isReady
              ? 'border border-emerald-400/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
              : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110'}"
          >
            {mySlot?.isReady ? $t('online.cancelReadyBtn') : `✓ ${$t('online.readyBtn')}`}
          </button>

          <button
            type="button"
            onclick={exitRoom}
            class="rounded-2xl border border-slate-700 bg-slate-800 px-5 py-3.5 text-sm font-bold text-slate-300 hover:bg-slate-700"
          >
            {$t('game.backHome')}
          </button>
        </div>
      {/if}
    </div>
  </div>
{:else}
  <div class="space-y-4">
    {#if gameState.phase === 'PAUSED_DISCONNECT'}
      <div class="rounded-2xl border border-orange-500/50 bg-orange-500/15 px-4 py-3 text-center text-sm font-bold text-orange-200 animate-pulse">
        {$t('online.disconnectPause', { seconds: disconnectSecondsLeft })}
      </div>
    {/if}

    <div class="grid gap-3 sm:grid-cols-2">
      {#if gameState.players.LEFT}
        <PlayerPlate
          username={gameState.players.LEFT.username}
          level={gameState.players.LEFT.level}
          resetCount={gameState.players.LEFT.resetCount}
          activeBadge={gameState.players.LEFT.activeBadge}
          isActiveTurn={gameState.activeSide === 'LEFT' && gameState.phase !== 'FINISHED'}
          compact={true}
        />
      {/if}

      {#if gameState.players.RIGHT}
        <PlayerPlate
          username={gameState.players.RIGHT.username}
          level={gameState.players.RIGHT.level}
          resetCount={gameState.players.RIGHT.resetCount}
          activeBadge={gameState.players.RIGHT.activeBadge}
          isActiveTurn={gameState.activeSide === 'RIGHT' && gameState.phase !== 'FINISHED'}
          compact={true}
        />
      {/if}
    </div>

    <OctagonalBoard
      {gameState}
      lastEffect={$gameStore.lastEffect}
      effectSeq={$gameStore.effectSeq}
      {canInteract}
      onFlipTile={(slotId) => gameStore.flipTile(slotId)}
    />

    <div class="flex justify-center pt-2">
      <button
        type="button"
        onclick={exitRoom}
        class="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors"
      >
        ← {$t('game.backHome')}
      </button>
    </div>
  </div>

  {#if gameState.phase === 'FINISHED'}
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div class="w-full max-w-md rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5">
        <div class="text-center">
          <div class="text-4xl mb-2">{gameState.isDraw ? '🤝' : '🏆'}</div>
          <h2 class="text-2xl font-black text-white">
            {gameState.isDraw ? $t('game.drawTitle') : $t('game.victoryTitle', { name: winnerName })}
          </h2>
          <p class="mt-1 text-xs text-slate-400">
            {gameState.finishReason === 'FORFEIT' ? $t('game.finishForfeit') : $t('game.finishPairs')}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-3 text-center">
          <div>
            <div class="text-xs text-slate-400 truncate">{gameState.players.LEFT?.username}</div>
            <div class="text-2xl font-black text-amber-300">
              {gameState.players.LEFT?.capturedPairs.length ?? 0}
            </div>
          </div>
          <div>
            <div class="text-xs text-slate-400 truncate">{gameState.players.RIGHT?.username}</div>
            <div class="text-2xl font-black text-sky-300">
              {gameState.players.RIGHT?.capturedPairs.length ?? 0}
            </div>
          </div>
        </div>

        {#if $gameStore.lastRewards}
          <div class="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-2 text-xs">
            <div class="font-extrabold uppercase tracking-wider text-slate-400">
              {$t('game.rewardsTitle')}
            </div>
            <div class="flex justify-between">
              <span class="text-slate-300">{$t('game.xpBase')}</span>
              <span class="font-mono font-bold text-white">+{$gameStore.lastRewards.baseXp} XP</span>
            </div>
            {#if $gameStore.lastRewards.appliedXpMultiplier > 1}
              <div class="flex justify-between text-emerald-300">
                <span>{$t('game.xpBoost')}</span>
                <span class="font-mono font-bold">x{$gameStore.lastRewards.appliedXpMultiplier.toFixed(1)}</span>
              </div>
            {/if}
            <div class="flex justify-between border-t border-slate-800 pt-2 text-sm font-black text-amber-300">
              <span>{$t('game.xpTotal')}</span>
              <span>+{$gameStore.lastRewards.finalXp} XP</span>
            </div>
            <div class="flex justify-between text-slate-300">
              <span>{$t('game.rpTotal')}</span>
              <span class="font-mono font-bold">+{$gameStore.lastRewards.rankingPoints} RP</span>
            </div>
            {#if $gameStore.sessionKind !== 'ONLINE'}
              <p class="pt-1 text-[11px] text-slate-500">{$t('game.botNoRpHint')}</p>
            {/if}
          </div>
        {/if}

        {#if $gameStore.rematchRequestedByMe}
          <p class="text-center text-xs font-semibold text-sky-300 animate-pulse">
            {$t('online.waitingRematch')}
          </p>
        {/if}

        <div class="flex gap-3">
          <button
            type="button"
            onclick={exitRoom}
            class="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-700"
          >
            {$t('game.backHome')}
          </button>
          {#if !isOnlineRoom || mySide !== null}
            <button
              type="button"
              disabled={$gameStore.rematchRequestedByMe}
              onclick={() => gameStore.requestRematch()}
              class="flex-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-black text-slate-950 hover:brightness-110 disabled:opacity-50"
            >
              {$t('game.rematch')}
            </button>
          {/if}
        </div>
      </div>
    </div>
  {/if}
{/if}
