<script lang="ts">
  // ============================================================================
  // LAYOUT GLOBAL DE LA APLICACIÓN SVELTEKIT
  // Precarga activos vectoriales/audio, inicia sesión anónima y Vercel Analytics.
  // ============================================================================
  import '../app.css';
  import { onMount } from 'svelte';
  import { dev } from '$app/environment';
  import { injectAnalytics } from '@vercel/analytics/sveltekit';
  import { preloadGameAssets } from '$lib/services/assetPreloader';
  import { authStore } from '$lib/stores/authStore';
  import Navbar from '$lib/components/ui/Navbar.svelte';
  import AuthBanner from '$lib/components/ui/AuthBanner.svelte';

  injectAnalytics({ mode: dev ? 'development' : 'production' });

  let { children } = $props();

  onMount(() => {
    preloadGameAssets();
    void authStore.init();
  });
</script>

<div class="flex min-h-dvh flex-col bg-slate-950 text-slate-100">
  <Navbar />
  <AuthBanner />
  <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:py-7">
    {@render children()}
  </main>
</div>
