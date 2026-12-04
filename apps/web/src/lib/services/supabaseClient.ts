// ==============================================================================
// CLIENTE SUPABASE PARA EL NAVEGADOR (DEGRADACIÓN SEGURA SIN .ENV)
// Lee las variables públicas dinámicas de SvelteKit. Si el proyecto aún no tiene
// credenciales configuradas, devuelve null y la app sigue operando en modo local.
// ==============================================================================

import { browser } from '$app/environment';
import { env } from '$env/dynamic/public';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let initialized = false;

/** Devuelve el cliente Supabase activo o null si no hay variables públicas configuradas */
export function getSupabaseClient(): SupabaseClient | null {
  if (!browser) return null;
  if (initialized) return cachedClient;
  initialized = true;

  const url = env.PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  return cachedClient;
}

/** Indica si el cliente web tiene conexión configurada con Supabase */
export function isSupabaseConfigured(): boolean {
  return getSupabaseClient() !== null;
}
