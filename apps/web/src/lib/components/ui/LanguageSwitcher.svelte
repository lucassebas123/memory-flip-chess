<script lang="ts">
  // ============================================================================
  // SELECTOR DE IDIOMA INSTANTÁNEO (ESPAÑOL POR DEFECTO / INGLÉS)
  // ============================================================================
  import { locale, setLocale } from '$lib/i18n';
</script>

<div
  class="inline-flex items-center rounded-full border border-slate-700/80 bg-slate-900/90 p-0.5 text-xs font-semibold"
  role="group"
  aria-label="Language switcher"
>
  <button
    type="button"
    onclick={() => setLocale('es')}
    class="rounded-full px-2.5 py-1 transition-colors {$locale === 'es'
      ? 'bg-amber-500 text-slate-950 shadow-sm'
      : 'text-slate-400 hover:text-slate-100'}"
  >
    ES
  </button>
  <button
    type="button"
    onclick={() => setLocale('en')}
    class="rounded-full px-2.5 py-1 transition-colors {$locale === 'en'
      ? 'bg-amber-500 text-slate-950 shadow-sm'
      : 'text-slate-400 hover:text-slate-100'}"
  >
    EN
  </button>
</div>
