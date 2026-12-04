<script lang="ts">
  // ============================================================================
  // LAYOUT GLOBAL DE LA APLICACIÓN SVELTEKIT
  // Precarga activos vectoriales/audio e inicia la sesión anónima silenciosa.
  // ============================================================================
  import '../app.css';
  import { onMount } from 'svelte';
  import { preloadGameAssets } from '$lib/services/assetPreloader';
  import { authStore } from '$lib/stores/authStore';
  import Navbar from '$lib/components/ui/Navbar.svelte';
  import AuthBanner from '$lib/components/ui/AuthBanner.svelte';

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
