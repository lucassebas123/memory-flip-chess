// Configuración principal de SvelteKit.
// Usa adapter-auto para detectar automáticamente Cloudflare Pages o Vercel al desplegar.
import adapter from '@sveltejs/adapter-auto';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  // Preprocesa TypeScript y PostCSS/Tailwind dentro de los componentes .svelte
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter()
  }
};

export default config;
