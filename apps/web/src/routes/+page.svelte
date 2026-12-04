<script lang="ts">
  // ============================================================================
  // PANTALLA DE INICIO / LOBBY PRINCIPAL
  // Permite lanzar partidas locales (Bot / 1v1) o crear/unirse a salas online.
  // ============================================================================
  import { goto } from '$app/navigation';
  import { t } from '$lib/i18n';
  import { authStore } from '$lib/stores/authStore';
  import { gameStore } from '$lib/stores/gameStore';
  import { settingsStore } from '$lib/stores/settingsStore';
  import type { BoardSize, BotDifficulty, GameMode } from '@memory-flip-chess/shared';
  import PlayerPlate from '$lib/components/progression/PlayerPlate.svelte';

  let nicknameInput = $state($authStore.username);
  let joinCodeInput = $state('');

  const modes: readonly GameMode[] = ['CLASSIC', 'BLITZ', 'CHAIN'];
  const difficulties: readonly BotDifficulty[] = ['EASY', 'MEDIUM', 'HARD'];

  function saveNickname() {
    authStore.updateUsername(nicknameInput);
  }

  /** Genera un código corto legible de 6 caracteres (sin letras ambiguas O/0/I/1) */
  function generateRoomCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  function launchLocalMatch(sessionKind: 'LOCAL_BOT' | 'LOCAL_PVP') {
    const roomId = `local-${Math.random().toString(36).slice(2, 8)}`;
    gameStore.startLocalMatch({
      roomId,
      sessionKind,
      mode: $settingsStore.preferredMode,
      boardSize: $settingsStore.preferredBoardSize,
      botDifficulty: $settingsStore.preferredBotDifficulty,
      profile: $authStore
    });
    goto(`/room/${roomId}`);
  }

  function createOnlineRoom() {
    const roomCode = generateRoomCode();
    const params = new URLSearchParams({
      mode: $settingsStore.preferredMode,
      size: String($settingsStore.preferredBoardSize)
    });
    goto(`/room/${roomCode}?${params.toString()}`);
  }

  function joinOnlineRoomByCode() {
    const cleaned = joinCodeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (cleaned.length < 3) return;
    goto(`/room/${cleaned}`);
  }
</script>

<div class="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-start">
  <!-- Columna izquierda: presentación y configuración de mesa -->
  <section class="space-y-6">
    <div class="space-y-2">
      <h1 class="text-3xl sm:text-4xl font-black tracking-tight text-white">
        {$t('home.heroTitle')}
      </h1>
      <p class="text-sm sm:text-base text-slate-400">
        {$t('home.heroSubtitle')}
      </p>
    </div>

    <div class="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-5 shadow-xl">
      <h2 class="text-sm font-extrabold uppercase tracking-wider text-amber-300">
        {$t('home.quickSetup')}
      </h2>

      <!-- Selector de Modo de Juego -->
      <div>
        <div class="mb-2 text-xs font-bold text-slate-400">{$t('home.modeLabel')}</div>
        <div class="grid gap-2 sm:grid-cols-3">
          {#each modes as mode}
            <button
              type="button"
              onclick={() => settingsStore.setMode(mode)}
              class="rounded-xl border p-3 text-left transition-all {$settingsStore.preferredMode === mode
                ? 'border-amber-400 bg-amber-500/15 text-white'
                : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600'}"
            >
              <div class="text-sm font-extrabold">{$t(`mode.${mode}`)}</div>
              <div class="mt-1 text-[11px] text-slate-400">{$t(`mode.${mode}.desc`)}</div>
            </button>
          {/each}
        </div>
      </div>

      <!-- Selector de Tamaño del Tablero (52 octogonal vs 54 hexagonal) -->
      <div>
        <div class="mb-2 text-xs font-bold text-slate-400">{$t('home.boardSizeLabel')}</div>
        <div class="grid gap-2 sm:grid-cols-2">
          {#each [52, 54] as size}
            {@const boardSize = size as BoardSize}
            <button
              type="button"
              onclick={() => settingsStore.setBoardSize(boardSize)}
              class="rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition-all {$settingsStore.preferredBoardSize === boardSize
                ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600'}"
            >
              {$t(boardSize === 52 ? 'home.board52' : 'home.board54')}
            </button>
          {/each}
        </div>
      </div>

      <!-- Selector de Dificultad del Bot -->
      <div>
        <div class="mb-2 text-xs font-bold text-slate-400">{$t('home.botDifficultyLabel')}</div>
        <div class="grid grid-cols-3 gap-2">
          {#each difficulties as diff}
            <button
              type="button"
              onclick={() => settingsStore.setBotDifficulty(diff)}
              class="rounded-xl border px-2.5 py-2 text-center text-xs font-bold transition-all {$settingsStore.preferredBotDifficulty === diff
                ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600'}"
            >
              {$t(`bot.${diff}`)}
            </button>
          {/each}
        </div>
      </div>

      <!-- Botón principal Online 1v1 en tiempo real -->
      <button
        type="button"
        onclick={createOnlineRoom}
        class="w-full rounded-2xl bg-gradient-to-r from-sky-400 via-indigo-500 to-violet-500 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 transition-all"
      >
        🌐 {$t('home.createOnlineRoom')}
      </button>

      <!-- Botones de juego local (Bot y 1v1 en el mismo dispositivo) -->
      <div class="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onclick={() => launchLocalMatch('LOCAL_BOT')}
          class="rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110 transition-all"
        >
          🤖 {$t('home.playVsBot')}
        </button>

        <button
          type="button"
          onclick={() => launchLocalMatch('LOCAL_PVP')}
          class="rounded-2xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-extrabold text-white hover:bg-slate-700 transition-all"
        >
          👥 {$t('home.playLocalPvp')}
        </button>
      </div>

      <!-- Unión rápida a una sala privada mediante código -->
      <div class="border-t border-slate-800 pt-4">
        <label for="join-code-input" class="mb-2 block text-xs font-bold text-slate-400">
          {$t('home.joinByCodeLabel')}
        </label>
        <div class="flex gap-2">
          <input
            id="join-code-input"
            type="text"
            maxlength="12"
            bind:value={joinCodeInput}
            placeholder={$t('home.joinByCodePlaceholder')}
            onkeydown={(e) => e.key === 'Enter' && joinOnlineRoomByCode()}
            class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-sm uppercase tracking-widest text-white focus:border-sky-400 focus:outline-none"
          />
          <button
            type="button"
            onclick={joinOnlineRoomByCode}
            class="rounded-xl border border-sky-500/50 bg-sky-500/15 px-5 py-2 text-xs font-extrabold text-sky-200 hover:bg-sky-500/25 transition-colors"
          >
            {$t('home.joinByCodeBtn')}
          </button>
        </div>
      </div>
    </div>
  </section>

  <!-- Columna derecha: placa actual del jugador, apodo y Códice de Rangos -->
  <aside class="space-y-4">
    <PlayerPlate
      username={$authStore.username}
      level={$authStore.level}
      resetCount={$authStore.resetCount}
      currentXp={$authStore.currentXp}
      activeBadge={$authStore.activeBadge}
      showXpBar={true}
    />

    <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <label for="nickname-input" class="block text-xs font-bold text-slate-400 mb-2">
        {$t('auth.nicknameLabel')}
      </label>
      <div class="flex gap-2">
        <input
          id="nickname-input"
          type="text"
          maxlength="24"
          bind:value={nicknameInput}
          placeholder={$t('auth.nicknamePlaceholder')}
          class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
        />
        <button
          type="button"
          onclick={saveNickname}
          class="rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700 transition-colors"
        >
          {$t('auth.saveNickname')}
        </button>
      </div>
    </div>

    <a
      href="/ranks"
      class="block rounded-2xl border border-amber-500/30 bg-gradient-to-br from-slate-900 to-amber-950/30 p-4 hover:border-amber-400/70 transition-all"
    >
      <div class="text-sm font-extrabold text-amber-300">✦ {$t('home.exploreRanks')}</div>
      <p class="mt-1 text-xs text-slate-400">{$t('ranks.pageSubtitle')}</p>
    </a>
  </aside>
</div>
