<script lang="ts">
  // ============================================================================
  // BARRA DE NAVEGACIÓN SUPERIOR CON CONTROL RÁPIDO DE AUDIO E IDIOMA
  // ============================================================================
  import { page } from '$app/stores';
  import { t } from '$lib/i18n';
  import { authStore } from '$lib/stores/authStore';
  import { settingsStore } from '$lib/stores/settingsStore';
  import { soundManager } from '$lib/audio/soundManager';
  import { resolvePlayerPresentation } from '@memory-flip-chess/shared';
  import LanguageSwitcher from './LanguageSwitcher.svelte';

  const presentation = $derived(
    resolvePlayerPresentation($authStore.username, $authStore.resetCount, $authStore.level)
  );

  const navLinks = [
    { href: '/', key: 'nav.play' },
    { href: '/ranks', key: 'nav.ranks' },
    { href: '/leaderboard', key: 'nav.leaderboard' },
    { href: '/profile', key: 'nav.profile' }
  ] as const;

  function handleToggleMute() {
    settingsStore.toggleMute();
    if (!$settingsStore.isMuted) {
      soundManager.play('suction');
    }
  }
</script>

<header class="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
  <div class="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5">
    <a href="/" class="flex items-center gap-2.5 group">
      <div
        class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 font-black text-slate-950 shadow-lg shadow-amber-500/20 transition-transform group-hover:scale-105"
      >
        MF
      </div>
      <div class="hidden sm:block">
        <div class="text-sm font-extrabold tracking-tight text-slate-100">{$t('app.name')}</div>
        <div class="text-[11px] text-slate-400">{$t('app.tagline')}</div>
      </div>
    </a>

    <nav class="flex items-center gap-1 sm:gap-2">
      {#each navLinks as link}
        {@const isActive = $page.url.pathname === link.href}
        <a
          href={link.href}
          class="rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors {isActive
            ? 'bg-slate-800 text-amber-300'
            : 'text-slate-300 hover:bg-slate-900 hover:text-white'}"
        >
          {$t(link.key)}
        </a>
      {/each}
    </nav>

    <div class="flex items-center gap-2">
      <a
        href="/profile"
        class="hidden md:flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold transition-transform hover:scale-105 {presentation.resetTier.plateClasses}"
      >
        {#if presentation.resetTag}
          <span class="rounded px-1.5 py-0.5 text-[10px] border {presentation.resetTier.badgeClasses}">
            {presentation.resetTag}
          </span>
        {/if}
        <span class={presentation.resetTier.nameTextClasses}>{presentation.username}</span>
        <span class="text-slate-400">· {$t('progression.levelShort')} {presentation.level}</span>
      </a>

      <!-- Botón rápido de silencio / sonido -->
      <button
        type="button"
        onclick={handleToggleMute}
        title={$settingsStore.isMuted ? $t('audio.unmute') : $t('audio.mute')}
        aria-label={$settingsStore.isMuted ? $t('audio.unmute') : $t('audio.mute')}
        class="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900/90 text-sm transition-colors hover:border-amber-400/60"
      >
        {$settingsStore.isMuted ? '🔇' : '🔊'}
      </button>

      <LanguageSwitcher />
    </div>
  </div>
</header>
