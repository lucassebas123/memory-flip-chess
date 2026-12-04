<script lang="ts">
  // ============================================================================
  // MODAL DE CEREMONIA DE ASCENSO (RESET AL ALCANZAR NIVEL 100)
  // ============================================================================
  import { t } from '$lib/i18n';
  import { resolvePlayerPresentation } from '@memory-flip-chess/shared';
  import PlayerPlate from './PlayerPlate.svelte';

  interface Props {
    isOpen: boolean;
    username: string;
    currentResetCount: number;
    onConfirm: () => void;
    onCancel: () => void;
  }

  let { isOpen, username, currentResetCount, onConfirm, onCancel }: Props = $props();

  const nextReset = $derived(currentResetCount + 1);
  const nextPresentation = $derived(resolvePlayerPresentation(username, nextReset, 1));
</script>

{#if isOpen}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
    <div
      class="w-full max-w-md rounded-3xl border border-amber-400/50 bg-slate-900 p-6 shadow-2xl shadow-amber-500/20"
    >
      <div class="text-center">
        <div class="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 text-3xl">
          ✦
        </div>
        <h2 class="text-xl font-black text-amber-300">{$t('progression.resetModalTitle')}</h2>
        <p class="mt-2 text-sm text-slate-300">
          {$t('progression.resetModalDesc', {
            nextReset,
            tierName: $t(nextPresentation.resetTier.nameI18nKey)
          })}
        </p>
      </div>

      <div class="my-5">
        <PlayerPlate
          {username}
          level={1}
          resetCount={nextReset}
          showXpBar={true}
          currentXp={0}
        />
      </div>

      <div class="flex gap-3">
        <button
          type="button"
          onclick={onCancel}
          class="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-700 transition-colors"
        >
          {$t('progression.cancel')}
        </button>
        <button
          type="button"
          onclick={onConfirm}
          class="flex-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-110 transition-all"
        >
          {$t('progression.confirmReset')}
        </button>
      </div>
    </div>
  </div>
{/if}
