// ==============================================================================
// VALIDADORES ZOD PARA MENSAJES CLIENTE -> SERVIDOR
// Descarta cualquier payload malformado o fuera de rango antes de tocar la FSM.
// Escrito con API compatible tanto con Zod v3 como con Zod v4.
// ==============================================================================

import { z } from 'zod';

/** Esquema de modos de juego permitidos */
export const gameModeSchema = z.enum(['CLASSIC', 'BLITZ', 'CHAIN', 'BOT']);

/** Esquema de lados válidos del tablero */
export const playerSideSchema = z.enum(['LEFT', 'RIGHT']);

/** Esquema de dificultades permitidas para el Bot */
export const botDifficultySchema = z.enum(['EASY', 'MEDIUM', 'HARD']);

/** Esquema estricto de tamaños de tablero permitidos (52 o 54) */
export const boardSizeSchema = z.union([z.literal(52), z.literal(54)]);

/** Expresión regular estricta para validar UUID v4/estándar sin advertencias de versión */
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Esquema de mensaje para unirse a una sala */
export const joinRoomMessageSchema = z.object({
  type: z.literal('JOIN_ROOM'),
  username: z.string().trim().min(2).max(24),
  userId: z.string().regex(UUID_REGEX).nullable(),
  level: z.number().int().min(1).max(100),
  resetCount: z.number().int().min(0).max(9999),
  activeBadge: z.string().max(32).nullable(),
  preferredSide: playerSideSchema.optional()
});

/** Esquema de mensaje para configurar reglas de sala en el Lobby */
export const configureRoomMessageSchema = z.object({
  type: z.literal('CONFIGURE_ROOM'),
  mode: gameModeSchema,
  boardSize: boardSizeSchema,
  deckId: z.string().min(1).max(32),
  botDifficulty: botDifficultySchema.optional()
});

/** Esquema de mensaje para confirmar estado listo en el Lobby */
export const setReadyMessageSchema = z.object({
  type: z.literal('SET_READY'),
  isReady: z.boolean()
});

/** Esquema de mensaje para solicitar el volteo de una ficha por índice */
export const flipTileMessageSchema = z.object({
  type: z.literal('FLIP_TILE'),
  slotId: z.number().int().min(0).max(53)
});

/** Esquema de mensaje para solicitar revancha inmediata */
export const requestRematchMessageSchema = z.object({
  type: z.literal('REQUEST_REMATCH')
});

/** Esquema de mensaje para medir latencia cliente-servidor */
export const pingMessageSchema = z.object({
  type: z.literal('PING'),
  clientTimestamp: z.number().int().nonnegative()
});

/** Unión discriminada de todos los mensajes aceptados desde el cliente */
export const clientMessageSchema = z.discriminatedUnion('type', [
  joinRoomMessageSchema,
  configureRoomMessageSchema,
  setReadyMessageSchema,
  flipTileMessageSchema,
  requestRematchMessageSchema,
  pingMessageSchema
]);

/** Valida de forma segura un payload JSON crudo recibido por WebSocket */
export function parseClientMessage(rawInput: unknown) {
  return clientMessageSchema.safeParse(rawInput);
}
