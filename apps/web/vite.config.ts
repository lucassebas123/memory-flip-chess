// Configuración del empaquetador Vite para el frontend en SvelteKit.
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sveltekit()],
  server: {
    // Puerto local de desarrollo para el cliente web
    port: 5173
  }
});
