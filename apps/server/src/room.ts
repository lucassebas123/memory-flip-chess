// ==============================================================================
// SERVIDOR AUTORITATIVO DE SALA EN TIEMPO REAL (PARTYSERVER / CLOUDFLARE EDGE)
// Cada sala corre aislada en un Durable Object manteniendo el tablero real en
// memoria privada (Política Zero-Leak), validando payloads con Zod, aplicando
// Rate Limiting y persistiendo resultados y Elo en Supabase al finalizar.
// ==============================================================================

import { routePartykitRequest, Server } from 'partyserver';
import type { Connection, WSMessage } from 'partyserver';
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

/** Variables y bindings inyectados por Cloudflare Workers en el entorno */
export interface WorkerEnv extends ServerEnvConfig {
  Main: DurableObjectNamespace;
}

/** Metadatos en memoria asociados a cada conexión WebSocket activa */
interface ConnectionMeta {
  side: PlayerSide | null;
  userId: string | null;
}

export class MemoryRoom extends Server<WorkerEnv> {
  // Desactivamos hibernación durante partidas activas para mantener relojes exactos
  static override options = { hibernate: false };

  private gameState: InternalGameState | null = null;
  private readonly connections = new Map<string, ConnectionMeta>();
  private readonly sideToConnectionId = new Map<PlayerSide, string>();
  private readonly rematchVotes = new Set<PlayerSide>();
  private readonly rateLimiter = new ConnectionRateLimiter(12, 1000);
  private hasPersistedCurrentMatch = false;

  private memorizationTimer: ReturnType<typeof setTimeout> | null = null;
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;

  /** Inicializa el estado de la sala con el código asignado por PartyServer */
  public override onStart(): void {
    this.ensureGameState();
  }

  /** Garantiza que el estado de la sala exista antes de procesar eventos */
  private ensureGameState(): InternalGameState {
    if (this.gameState === null) {
      this.gameState = createInitialRoomState({
        roomId: this.name,
        mode: 'CLASSIC',
        boardSize: 52,
        deckId: DEFAULT_DECK_ID
      });
    }
    return this.gameState;
  }

  /**
   * Endpoint HTTP para verificación de salud y liquidación programada (Cron)
   * de rankings Diario/Semanal mediante `Authorization: Bearer <CRON_SECRET>`.
   */
  public override async onRequest(request: Request): Promise<Response> {
    const state = this.ensureGameState();
    const url = new URL(request.url);
    const corsHeaders = {
      'content-type': 'application/json',
      'access-control-allow-origin': '*'
    };

    if (request.method === 'POST' && url.searchParams.get('action') === 'settle') {
      const envConfig = this.getServerEnv();
      const authHeader = request.headers.get('authorization') ?? '';
      const expectedHeader = envConfig.CRON_SECRET ? `Bearer ${envConfig.CRON_SECRET}` : '';

      if (expectedHeader.length === 0 || Object.is(authHeader, expectedHeader) === false) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: corsHeaders
        });
      }

      try {
        const settlement = await triggerPeriodSettlement(envConfig);
        return new Response(JSON.stringify(settlement), {
          status: 200,
          headers: corsHeaders
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Settlement error';
        return new Response(JSON.stringify({ error: message }), {
          status: 500,
          headers: corsHeaders
        });
      }
    }

    return new Response(
      JSON.stringify({
        roomId: this.name,
        phase: state.phase,
        playersConnected: this.connections.size
      }),
      { status: 200, headers: corsHeaders }
    );
  }

  /** Registra una conexión entrante y le envía el estado sanitizado actual */
  public override onConnect(conn: Connection): void {
    const state = this.ensureGameState();
    this.connections.set(conn.id, { side: null, userId: null });
    this.sendToConnection(conn, {
      type: 'ROOM_SYNC',
      state: sanitizeGameStateForClient(state),
      yourSide: null,
      serverTimestamp: Date.now()
    });
  }

  /**
   * Procesa mensajes WebSocket entrantes.
   * Nota de PartyServer: la firma recibe primero `sender` y luego `rawMessage`.
   */
  public override onMessage(sender: Connection, rawMessage: WSMessage): void {
    this.ensureGameState();
    if (typeof rawMessage === 'string') {
      if (this.rateLimiter.allow(sender.id) === false) {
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
      if (validation.success === false) {
        this.sendError(sender, 'INVALID_PAYLOAD', 'Message does not match protocol schema');
        return;
      }

      this.dispatchMessage(validation.data, sender);
    }
  }

  /** Gestiona desconexiones: libera asiento en Lobby o activa pausa de 30s */
  public override onClose(conn: Connection): void {
    const state = this.ensureGameState();
    this.rateLimiter.release(conn.id);
    const meta = this.connections.get(conn.id);
    this.connections.delete(conn.id);

    if (meta === undefined || meta.side === null) return;
    const side = meta.side;

    if (Object.is(this.sideToConnectionId.get(side), conn.id) === false) return;
    this.sideToConnectionId.delete(side);

    if (state.phase === 'LOBBY') {
      this.gameState = {
        ...state,
        players: { ...state.players, [side]: null }
      };
      this.broadcastRoomSync();
      return;
    }

    if (state.phase === 'FINISHED') {
      const player = state.players[side];
      if (player !== null) {
        this.gameState = {
          ...state,
          players: { ...state.players, [side]: { ...player, isConnected: false } }
        };
      }
      this.rematchVotes.delete(side);
      this.broadcastRoomSync();
      return;
    }

    this.clearTurnTimer();
    const result = handlePlayerDisconnect(state, side, Date.now());
    if (result.accepted) {
      this.gameState = result.state;
      this.scheduleDisconnectForfeitTimer();
      this.broadcastRoomSync();
    }
  }

  private getServerEnv(): ServerEnvConfig {
    return {
      SUPABASE_URL: this.env.SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: this.env.SUPABASE_SERVICE_ROLE_KEY,
      CRON_SECRET: this.env.CRON_SECRET
    };
  }

  private dispatchMessage(message: ClientMessage, sender: Connection): void {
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
    sender: Connection
  ): void {
    const state = this.ensureGameState();
    const existingMeta = this.connections.get(sender.id);
    if (existingMeta !== undefined && existingMeta.side !== null) {
      this.broadcastRoomSync();
      return;
    }

    // Reconexión legítima del mismo UUID dentro de la ventana de gracia
    if (msg.userId !== null) {
      for (const side of ['LEFT', 'RIGHT'] as const) {
        const seated = state.players[side];
        if (seated !== null && seated.userId === msg.userId && seated.isConnected === false) {
          this.connections.set(sender.id, { side, userId: msg.userId });
          this.sideToConnectionId.set(side, sender.id);

          const resumed = handlePlayerReconnect(state, side, Date.now());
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

    if (Object.is(state.phase, 'LOBBY') === false) {
      this.sendError(sender, 'ROOM_FULL', 'Match already in progress; joined as spectator');
      this.sendToConnection(sender, {
        type: 'ROOM_SYNC',
        state: sanitizeGameStateForClient(state),
        yourSide: null,
        serverTimestamp: Date.now()
      });
      return;
    }

    let assignedSide: PlayerSide | null = null;
    if (msg.preferredSide !== undefined && state.players[msg.preferredSide] === null) {
      assignedSide = msg.preferredSide;
    } else if (state.players.LEFT === null) {
      assignedSide = 'LEFT';
    } else if (state.players.RIGHT === null) {
      assignedSide = 'RIGHT';
    }

    if (assignedSide === null) {
      this.sendError(sender, 'ROOM_FULL', 'Both seats are occupied');
      this.sendToConnection(sender, {
        type: 'ROOM_SYNC',
        state: sanitizeGameStateForClient(state),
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
      ...state,
      players: { ...state.players, [assignedSide]: newSlot }
    };

    this.broadcastRoomSync();
  }

  private handleConfigureRoom(
    msg: Extract<ClientMessage, { type: 'CONFIGURE_ROOM' }>,
    sender: Connection
  ): void {
    const state = this.ensureGameState();
    const meta = this.connections.get(sender.id);
    if (meta === undefined || meta.side === null || Object.is(state.phase, 'LOBBY') === false) {
      return;
    }

    const safeMode = msg.mode === 'BOT' ? 'CLASSIC' : msg.mode;
    const resetReady = (slot: PlayerSlot | null): PlayerSlot | null =>
      slot !== null ? { ...slot, isReady: false } : null;

    this.gameState = {
      ...state,
      mode: safeMode,
      boardSize: msg.boardSize,
      totalPairs: msg.boardSize / 2,
      deckId: msg.deckId || DEFAULT_DECK_ID,
      players: {
        LEFT: resetReady(state.players.LEFT),
        RIGHT: resetReady(state.players.RIGHT)
      }
    };

    this.broadcastRoomSync();
  }

  private handleSetReady(
    msg: Extract<ClientMessage, { type: 'SET_READY' }>,
    sender: Connection
  ): void {
    const state = this.ensureGameState();
    const meta = this.connections.get(sender.id);
    if (meta === undefined || meta.side === null || Object.is(state.phase, 'LOBBY') === false) {
      return;
    }

    const slot = state.players[meta.side];
    if (slot === null) return;

    const updatedState: InternalGameState = {
      ...state,
      players: { ...state.players, [meta.side]: { ...slot, isReady: msg.isReady } }
    };
    this.gameState = updatedState;

    const left = updatedState.players.LEFT;
    const right = updatedState.players.RIGHT;
    if (
      left !== null &&
      right !== null &&
      left.isConnected &&
      right.isConnected &&
      left.isReady &&
      right.isReady
    ) {
      const started = startMatch(updatedState, Date.now());
      if (started.accepted) {
        this.rematchVotes.clear();
        this.hasPersistedCurrentMatch = false;
        this.gameState = started.state;
        this.syncTimersWithCurrentPhase();
      }
    }

    this.broadcastRoomSync();
  }

  private handleFlipTileMessage(slotId: number, sender: Connection): void {
    const state = this.ensureGameState();
    const meta = this.connections.get(sender.id);
    if (meta === undefined || meta.side === null) {
      this.sendError(sender, 'NOT_YOUR_TURN', 'Spectators cannot interact with the board');
      return;
    }

    if (Object.is(state.activeSide, meta.side) === false) {
      this.sendError(sender, 'NOT_YOUR_TURN', 'Wait for your turn');
      return;
    }

    const result = handleFlipTile(state, meta.side, slotId, Date.now());
    if (result.accepted === false) {
      this.sendError(sender, 'INVALID_MOVE', result.errorReason ?? 'Move rejected');
      return;
    }

    this.commitEngineTransition(result.state, result.effects);
  }

  private handleRequestRematch(sender: Connection): void {
    const state = this.ensureGameState();
    const meta = this.connections.get(sender.id);
    if (meta === undefined || meta.side === null || Object.is(state.phase, 'FINISHED') === false) {
      return;
    }

    this.rematchVotes.add(meta.side);
    const left = state.players.LEFT;
    const right = state.players.RIGHT;
    if (
      left !== null &&
      right !== null &&
      left.isConnected &&
      right.isConnected &&
      this.rematchVotes.has('LEFT') &&
      this.rematchVotes.has('RIGHT')
    ) {
      this.rematchVotes.clear();
      this.hasPersistedCurrentMatch = false;
      const nextStarter: PlayerSide = state.activeSide === 'LEFT' ? 'RIGHT' : 'LEFT';
      const restarted = startMatch(state, Date.now(), {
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

    if (nextState.phase === 'FINISHED' && this.hasPersistedCurrentMatch === false) {
      this.hasPersistedCurrentMatch = true;
      void persistCompletedOnlineMatch(nextState, this.getServerEnv()).catch(() => {
        // Evitar que un fallo externo de red interrumpa la sesión de la sala
      });
    }

    const sanitized = sanitizeGameStateForClient(nextState);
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
      this.broadcast(JSON.stringify(payload));
    }
  }

  private syncTimersWithCurrentPhase(): void {
    const state = this.ensureGameState();
    this.clearMemorizationTimer();
    this.clearTurnTimer();

    if (state.phase === 'FINISHED' || state.phase === 'LOBBY') {
      this.clearDisconnectTimer();
      return;
    }

    if (state.phase === 'LOCKED_MEMORIZATION') {
      const delayMs =
        state.memorizationUnlockAt !== null
          ? Math.max(100, state.memorizationUnlockAt - Date.now())
          : MEMORIZATION_LOCK_MS;

      this.memorizationTimer = setTimeout(() => {
        const current = this.ensureGameState();
        const resolved = resolveMemorizationLock(current, Date.now());
        if (resolved.accepted) {
          this.commitEngineTransition(resolved.state, resolved.effects);
        }
      }, delayMs);
      return;
    }

    if (
      state.turnDeadlineAt !== null &&
      (state.phase === 'WAITING_FIRST_FLIP' || state.phase === 'WAITING_SECOND_FLIP')
    ) {
      const delayMs = Math.max(50, state.turnDeadlineAt - Date.now());
      this.turnTimer = setTimeout(() => {
        const current = this.ensureGameState();
        const timedOut = handleTurnTimeout(current, Date.now());
        if (timedOut.accepted) {
          this.commitEngineTransition(timedOut.state, timedOut.effects);
        }
      }, delayMs);
    }
  }

  private scheduleDisconnectForfeitTimer(): void {
    const state = this.ensureGameState();
    this.clearDisconnectTimer();
    const delayMs =
      state.disconnectDeadlineAt !== null
        ? Math.max(500, state.disconnectDeadlineAt - Date.now())
        : DISCONNECT_GRACE_PERIOD_MS;

    this.disconnectTimer = setTimeout(() => {
      const current = this.ensureGameState();
      const forfeited = resolveDisconnectForfeit(current, Date.now());
      if (forfeited.accepted) {
        this.commitEngineTransition(forfeited.state, forfeited.effects);
      }
    }, delayMs);
  }

  private clearMemorizationTimer(): void {
    if (this.memorizationTimer !== null) {
      clearTimeout(this.memorizationTimer);
      this.memorizationTimer = null;
    }
  }

  private clearTurnTimer(): void {
    if (this.turnTimer !== null) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
  }

  private clearDisconnectTimer(): void {
    if (this.disconnectTimer !== null) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
  }

  private broadcastRoomSync(): void {
    const state = this.ensureGameState();
    const sanitized = sanitizeGameStateForClient(state);
    const now = Date.now();
    for (const conn of this.getConnections()) {
      const meta = this.connections.get(conn.id);
      this.sendToConnection(conn, {
        type: 'ROOM_SYNC',
        state: sanitized,
        yourSide: meta?.side ?? null,
        serverTimestamp: now
      });
    }
  }

  private sendToConnection(conn: Connection, message: ServerMessage): void {
    conn.send(JSON.stringify(message));
  }

  private sendError(
    conn: Connection,
    code: Extract<ServerMessage, { type: 'ERROR' }>['code'],
    message: string
  ): void {
    this.sendToConnection(conn, { type: 'ERROR', code, message });
  }
}

/** Punto de entrada HTTP/WebSocket del Cloudflare Worker que enruta /parties/main/:room */
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const routed = await routePartykitRequest(request, env);
    if (routed !== null) return routed;
    return new Response('Memory Flip Chess Edge Server Running', { status: 200 });
  }
} satisfies ExportedHandler<WorkerEnv>;
