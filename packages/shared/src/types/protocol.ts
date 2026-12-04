// ==============================================================================
// CONTRATOS DEL PROTOCOLO EN TIEMPO REAL (CLIENTE <-> SERVIDOR)
// Define tanto los eventos de entrada del motor como los efectos secundarios
// que el servidor PartyKit debe emitir a los sockets conectados.
// ==============================================================================

import type {
  BotDifficulty,
  BoardSize,
  GameMode,
  MatchFinishReason,
  PlayerSide,
  PublicGameState
} from './game';

/** Efectos secundarios puros emitidos por el motor para sincronizar red y audio */
export type EngineEffect =
  | {
      type: 'TILE_REVEALED';
      slotId: number;
      itemCode: string;
      bySide: PlayerSide;
    }
  | {
      type: 'PAIR_MATCHED';
      slotIds: [number, number];
      itemCode: string;
      bySide: PlayerSide;
      comboStreak: number;
      stolenFromOpponent: boolean;
    }
  | {
      type: 'PAIR_MISMATCHED';
      slotIds: [number, number];
      bySide: PlayerSide;
      lockDurationMs: number;
    }
  | {
      type: 'TILES_HIDDEN';
      slotIds: number[];
      nextActiveSide: PlayerSide;
    }
  | {
      type: 'TURN_TIMED_OUT';
      timedOutSide: PlayerSide;
      nextActiveSide: PlayerSide;
    }
  | {
      type: 'MATCH_FINISHED';
      winnerSide: PlayerSide | null;
      isDraw: boolean;
      reason: MatchFinishReason;
    };

/** Mensajes válidos enviados desde el navegador hacia el servidor PartyKit */
export type ClientMessage =
  | {
      type: 'JOIN_ROOM';
      username: string;
      userId: string | null;
      level: number;
      resetCount: number;
      activeBadge: string | null;
      preferredSide?: PlayerSide;
    }
  | {
      type: 'CONFIGURE_ROOM';
      mode: GameMode;
      boardSize: BoardSize;
      deckId: string;
      botDifficulty?: BotDifficulty;
    }
  | {
      type: 'SET_READY';
      isReady: boolean;
    }
  | {
      type: 'FLIP_TILE';
      slotId: number;
    }
  | {
      type: 'REQUEST_REMATCH';
    }
  | {
      type: 'PING';
      clientTimestamp: number;
    };

/** Mensajes autoritativos enviados desde PartyKit hacia los navegadores */
export type ServerMessage =
  | {
      type: 'ROOM_SYNC';
      state: PublicGameState;
      yourSide: PlayerSide | null;
      serverTimestamp: number;
    }
  | {
      type: 'ENGINE_EFFECT';
      effect: EngineEffect;
      state: PublicGameState;
      serverTimestamp: number;
    }
  | {
      type: 'ERROR';
      code:
        | 'INVALID_PAYLOAD'
        | 'RATE_LIMITED'
        | 'ROOM_FULL'
        | 'NOT_YOUR_TURN'
        | 'INVALID_MOVE';
      message: string;
    }
  | {
      type: 'PONG';
      clientTimestamp: number;
      serverTimestamp: number;
    };
