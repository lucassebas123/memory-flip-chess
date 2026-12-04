// Configuración de Tailwind CSS.
// Incluye tanto apps/web como packages/shared para que las clases de colores
// y placas de los 10 niveles de Reset no sean purgadas al compilar.
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{html,js,svelte,ts}',
    '../../packages/shared/src/**/*.ts'
  ],
  theme: {
    extend: {
      // Animaciones personalizadas para efectos de prestigio (ej. borde Mítico)
      keyframes: {
        prismBorder: {
          '0%, 100%': { borderColor: '#ec4899' },
          '33%': { borderColor: '#facc15' },
          '66%': { borderColor: '#22d3ee' }
        }
      },
      animation: {
        'prism-border': 'prismBorder 3s linear infinite'
      }
    }
  },
  plugins: []
};

export default config;
