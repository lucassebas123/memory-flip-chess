// ==============================================================================
// MOTOR DE INTERNACIONALIZACIÓN REACTIVO (ESPAÑOL POR DEFECTO / INGLÉS)
// Guarda la preferencia en localStorage y actualiza instantáneamente todos los
// componentes Svelte mediante el store derivado `t`.
// ==============================================================================

import { browser } from '$app/environment';
import { derived, writable } from 'svelte/store';
import { enLocale } from './locales/en';
import { esLocale } from './locales/es';

export type SupportedLocale = 'es' | 'en';

const STORAGE_KEY = 'mfc_locale';

const DICTIONARIES: Record<SupportedLocale, Record<string, string>> = {
  es: esLocale,
  en: enLocale
};

/** Lee el idioma guardado en el navegador, usando 'es' (Español) por defecto */
function getInitialLocale(): SupportedLocale {
  if (!browser) return 'es';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === 'en' ? 'en' : 'es';
}

/** Store reactivo del idioma activo */
export const locale = writable<SupportedLocale>(getInitialLocale());

/** Cambia el idioma activo, actualiza el atributo lang del HTML y persiste en disco */
export function setLocale(nextLocale: SupportedLocale): void {
  locale.set(nextLocale);
  if (browser) {
    window.localStorage.setItem(STORAGE_KEY, nextLocale);
    document.documentElement.lang = nextLocale;
  }
}

/** Alterna directamente entre Español e Inglés */
export function toggleLocale(): void {
  locale.update((current) => {
    const next: SupportedLocale = current === 'es' ? 'en' : 'es';
    if (browser) {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    }
    return next;
  });
}

/**
 * Función de traducción derivada: se suscribe como `$t('clave', { param: valor })`.
 * Si una clave no existe en el diccionario activo, recurre al español y luego a la clave cruda.
 */
export const t = derived(locale, ($locale) => {
  const activeDict = DICTIONARIES[$locale] ?? esLocale;
  return (key: string, params?: Record<string, string | number>): string => {
    let template = activeDict[key] ?? esLocale[key] ?? key;
    if (params) {
      for (const [paramKey, paramValue] of Object.entries(params)) {
        template = template.replaceAll(`{${paramKey}}`, String(paramValue));
      }
    }
    return template;
  };
});
