// ==============================================================================
// PUNTO DE ENTRADA DEL PAQUETE COMPARTIDO (@memory-flip-chess/shared)
// Exporta todos los tipos, constantes, validadores y motores para web y server.
// ==============================================================================

export * from './types/game';
export * from './types/progression';
export * from './types/protocol';

export * from './constants/board';
export * from './constants/decks';
export * from './constants/progression';

export * from './schemas/messages';

export * from './engine/boardGenerator';
export * from './engine/gameEngine';
export * from './engine/botAgent';
export * from './engine/progressionCalculator';
