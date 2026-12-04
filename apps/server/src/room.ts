// ==============================================================================
// SERVIDOR AUTORITATIVO DE SALA EN TIEMPO REAL (PARTYKIT EDGE + SUPABASE)
// Mantiene Zero-Leak, Rate Limiting, relojes autoritativos, persistencia al
// finalizar partidas online y endpoint HTTP protegido para cron de rankings.
// ==============================================================================

import type * as Party from 'partykit/server';
import {
  createInitialRoomState,
  DEFAULT_DECK_ID,
  DISCONNECT_GRACE_PERIOD_MS,
  handleFlipTile,
  handlePlayerDisconnect,
  handlePlayerReconnect,
  handleTurnTimeout,
  MEMORIZATION_LOCK_MS,
  parseClientMessage,
  resolveDisconnectForfeit,
  resolveMemorizationLock,
  sanitizeGameStateForClient,
  startMatch
} from '@memory-flip-chess/shared';
import type {
  ClientMessage,
  EngineEffect,
  InternalGameState,
  PlayerSide,
  PlayerSlot,
  ServerMessage
} from '@memory-flip-chess/shared';
import { ConnectionRateLimiter } from './rateLimiter';
import {
  persistCompletedOnlineMatch,
  triggerPeriodSettlement,
  type ServerEnvConfig
} from './persistence';

interface ConnectionMeta {
  side: PlayerSide | null;
  userId: string | null;
}

export default class MemoryRoom implements Party.Server {
  private gameState: InternalGameState;
  private readonly connections = new Map<string, ConnectionMeta>();
  private readonly sideToConnectionId = new Map<PlayerSide, string>();
  private readonly rematchVotes = new Set<PlayerSide>();
  private readonly rateLimiter = new ConnectionRateLimiter(12, 1000);
  private hasPersistedCurrentMatch = false;

  private memorizationTimer: ReturnType<typeof setTimeout> | null = null;
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(readonly room: Party.Room) {
    this.gameState = createInitialRoomState({
      roomId: room.id,
      mode: 'CLASSIC',
      boardSize: 52,
      deckId: DEFAULT_DECK_ID
    });
  }

  /**
   * Endpoint HTTP para diagnóstico y disparo programado (Cron) de liquidación
   * de rankings Diario/Semanal mediante cabecera `Authorization: Bearer <CRON_SECRET>`.
   */
  public async onRequest(req: Party.Request): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === 'POST' && url.searchParams.get('action') === 'settle') {
      const env = this.getServerEnv();
      const authHeader = req.headers.get('authorization') ?? '';
      if (!env.CRON_SECRET || authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'content-type': 'application/json' }
        });
      }

      try {
        const settlement = await triggerPeriodSettlement(env);
        return new Response(JSON.stringify(settlement), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Settlement error';
        return new Response(JSON.stringify({ error: message }), {
          status: 500,
          headers: { 'content-type': 'application/json' }
        });
      }
    }

    return new Response(
      JSON.stringify({
        roomId: this.room.id,
        phase: this.gameState.phase,
        playersConnected: this.connections.size
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  }

  public onConnect(conn: Party.Connection): void {
    this.connections.set(conn.id, { side: null, userId: null });
    this.sendToConnection(conn, {
      type: 'ROOM_SYNC',
      state: sanitizeGameStateForClient(this.gameState),
      yourSide: null,
      serverTimestamp: Date.now()
    });
  }

  public onMessage(rawMessage: string | ArrayBuffer, sender: Party.Connection): void {
    if (typeof rawMessage !== 'string') return;

    if (!this.rateLimiter.allow(sender.id)) {
      this.sendError(sender, 'RATE_LIMITED', 'Too many requests per second');
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawMessage);
    } catch {
      this.sendError(sender, 'INVALID_PAYLOAD', 'Malformed JSON payload');
      return;
    }

    const validation = parseClientMessage(parsedJson);
    if (!validation.success) {
      this.sendError(sender, 'INVALID_PAYLOAD', 'Message does not match protocol schema');
      return;
    }

    this.dispatchMessage(validation.data, sender);
  }

  public onClose(conn: Party.Connection): void {
    this.rateLimiter.release(conn.id);
    const meta = this.connections.get(conn.id);
    this.connections.delete(conn.id);

    if (!meta || !meta.side) return;
    const side = meta.side;

    if (this.sideToConnectionId.get(side) !== conn.id) return;
    this.sideToConnectionId.delete(side);

    if (this.gameState.phase === 'LOBBY') {
      this.gameState = {
        ...this.gameState,
        players: { ...this.gameState.players, [side]: null }
      };
      this.broadcastRoomSync();
      return;
    }

    if (this.gameState.phase === 'FINISHED') {
      const player = this.gameState.players[side];
      if (player) {
        this.gameState = {
          ...this.gameState,
          players: { ...this.gameState.players, [side]: { ...player, isConnected: false } }
        };
      }
      this.rematchVotes.delete(side);
      this.broadcastRoomSync();
      return;
    }

    this.clearTurnTimer();
    const result = handlePlayerDisconnect(this.gameState, side, Date.now());
    if (result.accepted) {
      this.gameState = result.state;
      this.scheduleDisconnectForfeitTimer();
      this.broadcastRoomSync();
    }
  }

  private getServerEnv(): ServerEnvConfig {
    const rawEnv = this.room.env as Record<string, string | undefined>;
    return {
      SUPABASE_URL: rawEnv.SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: rawEnv.SUPABASE_SERVICE_ROLE_KEY,
      CRON_SECRET: rawEnv.CRON_SECRET
    };
  }

  private dispatchMessage(message: ClientMessage, sender: Party.Connection): void {
    switch (message.type) {
      case 'PING':
        this.sendToConnection(sender, {
          type: 'PONG',
          clientTimestamp: message.clientTimestamp,
          serverTimestamp: Date.now()
        });
        return;
      case 'JOIN_ROOM':
        this.handleJoinRoom(message, sender);
        return;
      case 'CONFIGURE_ROOM':
        this.handleConfigureRoom(message, sender);
        return;
      case 'SET_READY':
        this.handleSetReady(message, sender);
        return;
      case 'FLIP_TILE':
        this.handleFlipTileMessage(message.slotId, sender);
        return;
      case 'REQUEST_REMATCH':
        this.handleRequestRematch(sender);
        return;
    }
  }

  private handleJoinRoom(
    msg: Extract<ClientMessage, { type: 'JOIN_ROOM' }>,
    sender: Party.Connection
  ): void {
    const existingMeta = this.connections.get(sender.id);
    if (existingMeta?.side) {
      this.broadcastRoomSync();
      return;
    }

    if (msg.userId) {
      for (const side of ['LEFT', 'RIGHT'] as const) {
        const seated = this.gameState.players[side];
        if (seated && seated.userId === msg.userId && !seated.isConnected) {
          this.connections.set(sender.id, { side, userId: msg.userId });
          this.sideToConnectionId.set(side, sender.id);

          const resumed = handlePlayerReconnect(this.gameState, side, Date.now());
          if (resumed.accepted) {
            this.gameState = resumed.state;
            this.clearDisconnectTimer();
            this.syncTimersWithCurrentPhase();
          }
          this.broadcastRoomSync();
          return;
        }
      }
    }

    if (this.gameState.phase !== 'LOBBY') {
      this.sendError(sender, 'ROOM_FULL', 'Match already in progress; joined as spectator');
      this.sendToConnection(sender, {
        type: 'ROOM_SYNC',
        state: sanitizeGameStateForClient(this.gameState),
        yourSide: null,
        serverTimestamp: Date.now()
      });
      return;
    }

    let assignedSide: PlayerSide | null = null;
    if (msg.preferredSide && this.gameState.players[msg.preferredSide] === null) {
      assignedSide = msg.preferredSide;
    } else if (this.gameState.players.LEFT === null) {
      assignedSide = 'LEFT';
    } else if (this.gameState.players.RIGHT === null) {
      assignedSide = 'RIGHT';
    }

    if (!assignedSide) {
      this.sendError(sender, 'ROOM_FULL', 'Both seats are occupied');
      this.sendToConnection(sender, {
        type: 'ROOM_SYNC',
        state: sanitizeGameStateForClient(this.gameState),
        yourSide: null,
        serverTimestamp: Date.now()
      });
      return;
    }

    const newSlot: PlayerSlot = {
      userId: msg.userId,
      username: msg.username,
      side: assignedSide,
      isBot: false,
      botDifficulty: null,
      isReady: false,
      isConnected: true,
      level: msg.level,
      resetCount: msg.resetCount,
      activeBadge: msg.activeBadge,
      capturedPairs: [],
      turnsTaken: 0,
      currentCombo: 0,
      maxCombo: 0,
      totalMoveTimeMs: 0
    };

    this.connections.set(sender.id, { side: assignedSide, userId: msg.userId });
    this.sideToConnectionId.set(assignedSide, sender.id);

    this.gameState = {
      ...this.gameState,
      players: { ...this.gameState.players, [assignedSide]: newSlot }
    };

    this.broadcastRoomSync();
  }

  private handleConfigureRoom(
    msg: Extract<ClientMessage, { type: 'CONFIGURE_ROOM' }>,
    sender: Party.Connection
  ): void {
    const meta = this.connections.get(sender.id);
    if (!meta?.side || this.gameState.phase !== 'LOBBY') return;

    const safeMode = msg.mode === 'BOT' ? 'CLASSIC' : msg.mode;
    const resetReady = (slot: PlayerSlot | null): PlayerSlot | null =>
      slot ? { ...slot, isReady: false } : null;

    this.gameState = {
      ...this.gameState,
      mode: safeMode,
      boardSize: msg.boardSize,
      totalPairs: msg.boardSize / 2,
      deckId: msg.deckId || DEFAULT_DECK_ID,
      players: {
        LEFT: resetReady(this.gameState.players.LEFT),
        RIGHT: resetReady(this.gameState.players.RIGHT)
      }
    };

    this.broadcastRoomSync();
  }

  private handleSetReady(
    msg: Extract<ClientMessage, { type: 'SET_READY' }>,
    sender: Party.Connection
  ): void {
    const meta = this.connections.get(sender.id);
    if (!meta?.side || this.gameState.phase !== 'LOBBY') return;

    const slot = this.gameState.players[meta.side];
    if (!slot) return;

    this.gameState = {
      ...this.gameState,
      players: { ...this.gameState.players, [meta.side]: { ...slot, isReady: msg.isReady } }
    };

    const left = this.gameState.players.LEFT;
    const right = this.gameState.players.RIGHT;
    if (left && right && left.isConnected && right.isConnected && left.isReady && right.isReady) {
      const started = startMatch(this.gameState, Date.now());
      if (started.accepted) {
        this.rematchVotes.clear();
        this.hasPersistedCurrentMatch = false;
        this.gameState = started.state;
        this.syncTimersWithCurrentPhase();
      }
    }

    this.broadcastRoomSync();
  }

  private handleFlipTileMessage(slotId: number, sender: Party.Connection): void {
    const meta = this.connections.get(sender.id);
    if (!meta?.side) {
      this.sendError(sender, 'NOT_YOUR_TURN', 'Spectators cannot interact with the board');
      return;
    }

    if (this.gameState.activeSide !== meta.side) {
      this.sendError(sender, 'NOT_YOUR_TURN', 'Wait for your turn');
      return;
    }

    const result = handleFlipTile(this.gameState, meta.side, slotId, Date.now());
    if (!result.accepted) {
      this.sendError(sender, 'INVALID_MOVE', result.errorReason ?? 'Move rejected');
      return;
    }

    this.commitEngineTransition(result.state, result.effects);
  }

  private handleRequestRematch(sender: Party.Connection): void {
    const meta = this.connections.get(sender.id);
    if (!meta?.side || this.gameState.phase !== 'FINISHED') return;

    this.rematchVotes.add(meta.side);
    const left = this.gameState.players.LEFT;
    const right = this.gameState.players.RIGHT;
    if (
      left?.isConnected &&
      right?.isConnected &&
      this.rematchVotes.has('LEFT') &&
      this.rematchVotes.has('RIGHT')
    ) {
      this.rematchVotes.clear();
      this.hasPersistedCurrentMatch = false;
      const nextStarter: PlayerSide = this.gameState.activeSide === 'LEFT' ? 'RIGHT' : 'LEFT';
      const restarted = startMatch(this.gameState, Date.now(), {
        forcedStartingSide: nextStarter
      });
      if (restarted.accepted) {
        this.gameState = restarted.state;
        this.syncTimersWithCurrentPhase();
        this.broadcastRoomSync();
      }
    }
  }

  private commitEngineTransition(nextState: InternalGameState, effects: EngineEffect[]): void {
    this.gameState = nextState;
    this.syncTimersWithCurrentPhase();

    // Persistir de forma asíncrona en Supabase únicamente al concluir la partida
    if (this.gameState.phase === 'FINISHED' && !this.hasPersistedCurrentMatch) {
      this.hasPersistedCurrentMatch = true;
      void persistCompletedOnlineMatch(this.gameState, this.getServerEnv()).catch(() => {
        // Evitar que un error de red en persistencia interrumpa la sala activa
      });
    }

    const sanitized = sanitizeGameStateForClient(this.gameState);
    const now = Date.now();

    if (effects.length === 0) {
      this.broadcastRoomSync();
      return;
    }

    for (const effect of effects) {
      const payload: ServerMessage = {
        type: 'ENGINE_EFFECT',
        effect,
        state: sanitized,
        serverTimestamp: now
      };
      this.room.broadcast(JSON.stringify(payload));
    }
  }

  private syncTimersWithCurrentPhase(): void {
    this.clearMemorizationTimer();
    this.clearTurnTimer();

    if (this.gameState.phase === 'FINISHED' || this.gameState.phase === 'LOBBY') {
      this.clearDisconnectTimer();
      return;
    }

    if (this.gameState.phase === 'LOCKED_MEMORIZATION') {
      const delayMs = this.gameState.memorizationUnlockAt
        ? Math.max(100, this.gameState.memorizationUnlockAt - Date.now())
        : MEMORIZATION_LOCK_MS;

      this.memorizationTimer = setTimeout(() => {
        const resolved = resolveMemorizationLock(this.gameState, Date.now());
        if (resolved.accepted) {
          this.commitEngineTransition(resolved.state, resolved.effects);
        }
      }, delayMs);
      return;
    }

    if (
      this.gameState.turnDeadlineAt !== null &&
      (this.gameState.phase === 'WAITING_FIRST_FLIP' ||
        this.gameState.phase === 'WAITING_SECOND_FLIP')
    ) {
      const delayMs = Math.max(50, this.gameState.turnDeadlineAt - Date.now());
      this.turnTimer = setTimeout(() => {
        const timedOut = handleTurnTimeout(this.gameState, Date.now());
        if (timedOut.accepted) {
          this.commitEngineTransition(timedOut.state, timedOut.effects);
        }
      }, delayMs);
    }
  }

  private scheduleDisconnectForfeitTimer(): void {
    this.clearDisconnectTimer();
    const delayMs = this.gameState.disconnectDeadlineAt
      ? Math.max(500, this.gameState.disconnectDeadlineAt - Date.now())
      : DISCONNECT_GRACE_PERIOD_MS;

    this.disconnectTimer = setTimeout(() => {
      const forfeited = resolveDisconnectForfeit(this.gameState, Date.now());
      if (forfeited.accepted) {
        this.commitEngineTransition(forfeited.state, forfeited.effects);
      }
    }, delayMs);
  }

  private clearMemorizationTimer(): void {
    if (this.memorizationTimer) {
      clearTimeout(this.memorizationTimer);
      this.memorizationTimer = null;
    }
  }

  private clearTurnTimer(): void {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
  }

  private clearDisconnectTimer(): void {
    if (this.disconnectTimer) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
  }

  private broadcastRoomSync(): void {
    const sanitized = sanitizeGameStateForClient(this.gameState);
    const now = Date.now();
    for (const conn of this.room.getConnections()) {
      const meta = this.connections.get(conn.id);
      this.sendToConnection(conn, {
        type: 'ROOM_SYNC',
        state: sanitized,
        yourSide: meta?.side ?? null,
        serverTimestamp: now
      });
    }
  }

  private sendToConnection(conn: Party.Connection, message: ServerMessage): void {
    conn.send(JSON.stringify(message));
  }

  private sendError(
    conn: Party.Connection,
    code: Extract<ServerMessage, { type: 'ERROR' }>['code'],
    message: string
  ): void {
    this.sendToConnection(conn, { type: 'ERROR', code, message });
  }
}
