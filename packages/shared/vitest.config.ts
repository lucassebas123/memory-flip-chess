// Configuración del ejecutor de pruebas unitarias Vitest para el paquete compartido.
// Permite validar la máquina de estados, el generador Fisher-Yates, el bot y la progresión.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Entorno Node puro para pruebas rápidas sin sobrecarga de navegador
    environment: 'node',
    // Habilita funciones globales como describe, it y expect
    globals: true,
    // Patrón de búsqueda de archivos de prueba
    include: ['tests/**/*.test.ts']
  }
});
