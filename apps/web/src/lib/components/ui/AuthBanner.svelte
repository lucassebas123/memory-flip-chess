<script lang="ts">
  // ============================================================================
  // BANNER DISCRETO DE CUENTA INVITADA (REGISTRO NO INVASIVO)
  // Informa sin interrumpir que el progreso ya se guarda y ofrece vincular cuenta.
  // ============================================================================
  import { t } from '$lib/i18n';
  import { authStore } from '$lib/stores/authStore';
</script>

{#if $authStore.isGuest}
  <div class="border-b border-slate-800/70 bg-slate-900/60">
    <div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1.5 text-xs">
      <div class="flex items-center gap-2 text-slate-300">
        <span class="h-2 w-2 rounded-full bg-emerald-400"></span>
        <span>{$t('auth.guestBanner')}</span>
      </div>
      <a
        href="/profile"
        class="shrink-0 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors"
      >
        {$t('auth.protectCta')}
      </a>
    </div>
  </div>
{/if}
