// ==============================================================================
// STORE UNIFICADO DEL CONTROLADOR DE PARTIDA (LOCAL BOT/1V1 + ONLINE PARTYKIT)
// Abstrae la fuente de estado: en modo local ejecuta el motor determinista en el
// navegador; en modo online delega toda la autoridad al servidor PartyKit.
// ==============================================================================

import { writable } from 'svelte/store';
import {
  BotMemoryAgent,
  createInitialRoomState,
  DEFAULT_DECK_ID,
  handleFlipTile,
  handleTurnTimeout,
  MEMORIZATION_LOCK_MS,
  resolveMemorizationLock,
  sanitizeGameStateForClient,
  startMatch
} from '@memory-flip-chess/shared';
import type {
  BoardSize,
  BotDifficulty,
  EngineEffect,
  GameMode,
  InternalGameState,
  MatchRewardBreakdown,
  PlayerSide,
  PlayerSlot,
  PublicGameState,
  ServerMessage
} from '@memory-flip-chess/shared';
import { authStore, type LocalPlayerProfile } from './authStore';
import {
  RoomSocketClient,
  type SocketConnectionStatus
} from '$lib/services/socketClient';

export type SessionKind = 'LOCAL_BOT' | 'LOCAL_PVP' | 'ONLINE';

export interface GameStoreSnapshot {
  sessionKind: SessionKind;
  publicState: PublicGameState | null;
  /** Lado controlado por el usuario actual (null si ingresó como espectador online) */
  localSide: PlayerSide | null;
  /** Último efecto secundario recibido (para animaciones y alertas) */
  lastEffect: EngineEffect | null;
  /** Secuencia incremental para disparar efectos consecutivos del mismo tipo */
  effectSeq: number;
  /** Desglose de recompensas XP y RP al finalizar la partida */
  lastRewards: MatchRewardBreakdown | null;
  /** Estado de conexión WebSocket en partidas online */
  connectionStatus: SocketConnectionStatus;
  /** Latencia medida ida y vuelta en milisegundos (RTT) */
  latencyMs: number | null;
  /** Indica si el usuario ya pulsó revancha en modo online */
  rematchRequestedByMe: boolean;
  /** Último mensaje de error informativo devuelto por el servidor */
  serverError: string | null;
}

const INITIAL_SNAPSHOT: GameStoreSnapshot = {
  sessionKind: 'LOCAL_BOT',
  publicState: null,
  localSide: 'LEFT',
  lastEffect: null,
  effectSeq: 0,
  lastRewards: null,
  connectionStatus: 'DISCONNECTED',
  latencyMs: null,
  rematchRequestedByMe: false,
  serverError: null
};

function createGameStore() {
  const { subscribe, set, update } = writable<GameStoreSnapshot>(INITIAL_SNAPSHOT);

  // Estado privado exclusivo para partidas locales (Bot / 1v1 mismo dispositivo)
  let internalState: InternalGameState | null = null;
  let botAgent: BotMemoryAgent | null = null;
  let currentSessionKind: SessionKind = 'LOCAL_BOT';

  // Cliente WebSocket exclusivo para partidas online en tiempo real
  let socketClient: RoomSocketClient | null = null;
  let onlineSide: PlayerSide | null = null;
  let hasRecordedOnlineFinish = false;

  // Temporizadores locales
  let memorizationTimer: ReturnType<typeof setTimeout> | null = null;
  let turnTimer: ReturnType<typeof setTimeout> | null = null;
  let botThinkTimer: ReturnType<typeof setTimeout> | null = null;

  function clearAllLocalTimers() {
    if (memorizationTimer) clearTimeout(memorizationTimer);
    if (turnTimer) clearTimeout(turnTimer);
    if (botThinkTimer) clearTimeout(botThinkTimer);
    memorizationTimer = null;
    turnTimer = null;
    botThinkTimer = null;
  }

  function disconnectOnlineSocket() {
    if (socketClient) {
      socketClient.disconnect();
      socketClient = null;
    }
    onlineSide = null;
    hasRecordedOnlineFinish = false;
  }

  /** Actualiza la UI en modo local, alimenta al Bot y programa temporizadores */
  function commitLocalState(nextState: InternalGameState, effects: EngineEffect[]) {
    internalState = nextState;
    const publicState = sanitizeGameStateForClient(nextState);

    if (botAgent) {
      for (const effect of effects) {
        if (effect.type === 'TILE_REVEALED') {
          botAgent.observeReveal(effect.slotId, effect.itemCode, nextState.turnNumber);
        } else if (effect.type === 'PAIR_MATCHED') {
          botAgent.observeCapture(effect.slotIds);
        }
      }
    }

    let earnedRewards: MatchRewardBreakdown | null = null;
    const finishEffect = effects.find((e) => e.type === 'MATCH_FINISHED');
    if (finishEffect && nextState.players.LEFT) {
      const outcome: 'WIN' | 'DRAW' | 'LOSS' = nextState.isDraw
        ? 'DRAW'
        : nextState.winnerSide === 'LEFT'
          ? 'WIN'
          : 'LOSS';

      earnedRewards = authStore.recordMatchOutcome({
        outcome,
        pairsCaptured: nextState.players.LEFT.capturedPairs.length,
        maxComboStreak: nextState.players.LEFT.maxCombo,
        isOnlineMatch: false
      });
    }

    const latestEffect = effects[effects.length - 1] ?? null;
    update((prev) => ({
      ...prev,
      sessionKind: currentSessionKind,
      publicState,
      localSide: currentSessionKind === 'LOCAL_PVP' ? nextState.activeSide : 'LEFT',
      lastEffect: latestEffect,
      effectSeq: latestEffect ? prev.effectSeq + 1 : prev.effectSeq,
      lastRewards: earnedRewards ?? prev.lastRewards
    }));

    scheduleLocalTimers(nextState);
  }

  function scheduleLocalTimers(state: InternalGameState) {
    clearAllLocalTimers();
    if (state.phase === 'FINISHED' || state.phase === 'LOBBY') return;

    if (state.phase === 'LOCKED_MEMORIZATION') {
      const remaining = state.memorizationUnlockAt
        ? Math.max(200, state.memorizationUnlockAt - Date.now())
        : MEMORIZATION_LOCK_MS;
      memorizationTimer = setTimeout(() => {
        if (!internalState) return;
        const resolved = resolveMemorizationLock(internalState, Date.now());
        if (resolved.accepted) commitLocalState(resolved.state, resolved.effects);
      }, remaining);
      return;
    }

    if (
      state.turnDeadlineAt !== null &&
      (state.phase === 'WAITING_FIRST_FLIP' || state.phase === 'WAITING_SECOND_FLIP')
    ) {
      const remaining = Math.max(50, state.turnDeadlineAt - Date.now());
      turnTimer = setTimeout(() => {
        if (!internalState) return;
        const timedOut = handleTurnTimeout(internalState, Date.now());
        if (timedOut.accepted) commitLocalState(timedOut.state, timedOut.effects);
      }, remaining);
    }

    const activePlayer = state.players[state.activeSide];
    if (
      botAgent &&
      activePlayer?.isBot &&
      (state.phase === 'WAITING_FIRST_FLIP' || state.phase === 'WAITING_SECOND_FLIP')
    ) {
      botThinkTimer = setTimeout(() => executeBotMove(), botAgent.getSimulatedThinkDelayMs());
    }
  }

  function executeBotMove() {
    if (!internalState || !botAgent) return;
    const state = internalState;
    const activeSide = state.activeSide;
    if (!state.players[activeSide]?.isBot) return;

    const publicState = sanitizeGameStateForClient(state);
    let chosenSlot: number | null = null;

    if (state.phase === 'WAITING_FIRST_FLIP') {
      chosenSlot = botAgent.chooseFirstTile(publicState.tiles, state.turnNumber);
    } else if (state.phase === 'WAITING_SECOND_FLIP') {
      const firstSlotId = state.selectedSlotIds[0];
      const firstTile = firstSlotId !== undefined ? publicState.tiles[firstSlotId] : undefined;
      if (firstSlotId !== undefined && firstTile?.itemCode) {
        chosenSlot = botAgent.chooseSecondTile(
          publicState.tiles,
          firstSlotId,
          firstTile.itemCode,
          state.turnNumber
        );
      }
    }

    if (chosenSlot === null) return;
    const result = handleFlipTile(internalState, activeSide, chosenSlot, Date.now());
    if (result.accepted) commitLocalState(result.state, result.effects);
  }

  /** Procesa mensajes autoritativos llegados desde PartyKit */
  function handleServerMessage(msg: ServerMessage) {
    if (msg.type === 'ERROR') {
      update((prev) => ({ ...prev, serverError: msg.message }));
      return;
    }

    if (msg.type === 'ROOM_SYNC') {
      onlineSide = msg.yourSide;
      if (msg.state.phase !== 'FINISHED') {
        hasRecordedOnlineFinish = false;
      }
      update((prev) => ({
        ...prev,
        sessionKind: 'ONLINE',
        publicState: msg.state,
        localSide: msg.yourSide,
        rematchRequestedByMe: msg.state.phase === 'FINISHED' ? prev.rematchRequestedByMe : false,
        lastRewards: msg.state.phase === 'FINISHED' ? prev.lastRewards : null,
        serverError: null
      }));
      return;
    }

    if (msg.type === 'ENGINE_EFFECT') {
      let earnedRewards: MatchRewardBreakdown | null = null;

      // Al concluir la partida online, registrar recompensas XP y RP para el asiento local
      if (
        msg.effect.type === 'MATCH_FINISHED' &&
        onlineSide &&
        !hasRecordedOnlineFinish
      ) {
        const mySlot = msg.state.players[onlineSide];
        if (mySlot) {
          hasRecordedOnlineFinish = true;
          const outcome: 'WIN' | 'DRAW' | 'LOSS' = msg.state.isDraw
            ? 'DRAW'
            : msg.state.winnerSide === onlineSide
              ? 'WIN'
              : 'LOSS';

          earnedRewards = authStore.recordMatchOutcome({
            outcome,
            pairsCaptured: mySlot.capturedPairs.length,
            maxComboStreak: mySlot.maxCombo,
            isOnlineMatch: true
          });
        }
      }

      update((prev) => ({
        ...prev,
        publicState: msg.state,
        lastEffect: msg.effect,
        effectSeq: prev.effectSeq + 1,
        lastRewards: earnedRewards ?? prev.lastRewards,
        serverError: null
      }));
    }
  }

  function buildHumanSlot(side: PlayerSide, profile: LocalPlayerProfile, customName?: string): PlayerSlot {
    return {
      userId: profile.userId,
      username: customName ?? profile.username,
      side,
      isBot: false,
      botDifficulty: null,
      isReady: true,
      isConnected: true,
      level: profile.level,
      resetCount: profile.resetCount,
      activeBadge: profile.activeBadge,
      capturedPairs: [],
      turnsTaken: 0,
      currentCombo: 0,
      maxCombo: 0,
      totalMoveTimeMs: 0
    };
  }

  function buildBotSlot(difficulty: BotDifficulty): PlayerSlot {
    const visuals: Record<BotDifficulty, { name: string; level: number; resetCount: number }> = {
      EASY: { name: 'Bot · Rookie', level: 12, resetCount: 0 },
      MEDIUM: { name: 'Bot · Tactician', level: 55, resetCount: 2 },
      HARD: { name: 'Bot · Grandmaster', level: 94, resetCount: 6 }
    };
    const v = visuals[difficulty];
    return {
      userId: null,
      username: v.name,
      side: 'RIGHT',
      isBot: true,
      botDifficulty: difficulty,
      isReady: true,
      isConnected: true,
      level: v.level,
      resetCount: v.resetCount,
      activeBadge: null,
      capturedPairs: [],
      turnsTaken: 0,
      currentCombo: 0,
      maxCombo: 0,
      totalMoveTimeMs: 0
    };
  }

  return {
    subscribe,

    /** Inicia una partida local (contra Bot o 1v1 en el mismo dispositivo) */
    startLocalMatch(params: {
      roomId: string;
      sessionKind: 'LOCAL_BOT' | 'LOCAL_PVP';
      mode: GameMode;
      boardSize: BoardSize;
      botDifficulty: BotDifficulty;
      profile: LocalPlayerProfile;
      secondPlayerName?: string;
    }) {
      disconnectOnlineSocket();
      clearAllLocalTimers();
      currentSessionKind = params.sessionKind;
      botAgent =
        params.sessionKind === 'LOCAL_BOT' ? new BotMemoryAgent(params.botDifficulty) : null;

      const lobby = createInitialRoomState({
        roomId: params.roomId,
        mode: params.mode,
        boardSize: params.boardSize,
        deckId: DEFAULT_DECK_ID
      });

      lobby.players.LEFT = buildHumanSlot('LEFT', params.profile);
      lobby.players.RIGHT =
        params.sessionKind === 'LOCAL_BOT'
          ? buildBotSlot(params.botDifficulty)
          : {
              ...buildHumanSlot('RIGHT', params.profile, params.secondPlayerName ?? 'Player 2'),
              userId: null,
              level: 1,
              resetCount: 0,
              activeBadge: null
            };

      const started = startMatch(lobby, Date.now());
      if (started.accepted) {
        set({
          ...INITIAL_SNAPSHOT,
          sessionKind: params.sessionKind,
          localSide: 'LEFT'
        });
        commitLocalState(started.state, started.effects);
      }
    },

    /** Conecta a una sala privada online alojada en PartyKit */
    connectOnlineRoom(params: {
      roomId: string;
      profile: LocalPlayerProfile;
      initialConfig?: { mode: GameMode; boardSize: BoardSize };
    }) {
      clearAllLocalTimers();
      disconnectOnlineSocket();
      internalState = null;
      botAgent = null;
      currentSessionKind = 'ONLINE';
      hasRecordedOnlineFinish = false;

      set({
        ...INITIAL_SNAPSHOT,
        sessionKind: 'ONLINE',
        localSide: null,
        connectionStatus: 'CONNECTING'
      });

      const client = new RoomSocketClient({
        onServerMessage: handleServerMessage,
        onStatusChange: (connectionStatus) => {
          update((prev) => ({ ...prev, connectionStatus }));
        },
        onLatencyUpdate: (latencyMs) => {
          update((prev) => ({ ...prev, latencyMs }));
        }
      });

      socketClient = client;
      let appliedInitialConfig = false;

      client.connect(params.roomId, () => {
        client.send({
          type: 'JOIN_ROOM',
          username: params.profile.username,
          userId: params.profile.userId,
          level: params.profile.level,
          resetCount: params.profile.resetCount,
          activeBadge: params.profile.activeBadge
        });

        // Si el usuario es el creador de la sala, aplica su configuración elegida una única vez
        if (params.initialConfig && !appliedInitialConfig) {
          appliedInitialConfig = true;
          client.send({
            type: 'CONFIGURE_ROOM',
            mode: params.initialConfig.mode,
            boardSize: params.initialConfig.boardSize,
            deckId: DEFAULT_DECK_ID
          });
        }
      });
    },

    /** Actualiza el modo o tamaño del tablero dentro del Lobby online */
    configureOnlineRoom(params: { mode: GameMode; boardSize: BoardSize }) {
      if (currentSessionKind !== 'ONLINE' || !socketClient) return;
      socketClient.send({
        type: 'CONFIGURE_ROOM',
        mode: params.mode,
        boardSize: params.boardSize,
        deckId: DEFAULT_DECK_ID
      });
    },

    /** Marca o desmarca el estado "Listo" dentro del Lobby online */
    setOnlineReady(isReady: boolean) {
      if (currentSessionKind !== 'ONLINE' || !socketClient) return;
      socketClient.send({ type: 'SET_READY', isReady });
    },

    /** Procesa el volteo de una ficha (delegando al servidor si la sala es online) */
    flipTile(slotId: number) {
      if (currentSessionKind === 'ONLINE') {
        if (!socketClient || !onlineSide) return;
        socketClient.send({ type: 'FLIP_TILE', slotId });
        return;
      }

      if (!internalState) return;
      const actingSide: PlayerSide =
        currentSessionKind === 'LOCAL_PVP' ? internalState.activeSide : 'LEFT';
      if (internalState.players[actingSide]?.isBot) return;

      const result = handleFlipTile(internalState, actingSide, slotId, Date.now());
      if (result.accepted) commitLocalState(result.state, result.effects);
    },

    /** Solicita revancha instantánea (local o coordinada online) */
    requestRematch() {
      if (currentSessionKind === 'ONLINE') {
        if (!socketClient || !onlineSide) return;
        socketClient.send({ type: 'REQUEST_REMATCH' });
        update((prev) => ({ ...prev, rematchRequestedByMe: true }));
        return;
      }

      if (!internalState) return;
      clearAllLocalTimers();
      if (botAgent) {
        botAgent = new BotMemoryAgent(botAgent.getDifficulty());
      }
      const nextStarter: PlayerSide = internalState.activeSide === 'LEFT' ? 'RIGHT' : 'LEFT';
      const restarted = startMatch(internalState, Date.now(), {
        forcedStartingSide: nextStarter
      });
      if (restarted.accepted) {
        update((prev) => ({ ...prev, lastRewards: null }));
        commitLocalState(restarted.state, restarted.effects);
      }
    },

    /** Sale de la sala limpiando temporizadores locales y cerrando el WebSocket */
    leaveRoom() {
      clearAllLocalTimers();
      disconnectOnlineSocket();
      internalState = null;
      botAgent = null;
      set(INITIAL_SNAPSHOT);
    }
  };
}

export const gameStore = createGameStore();
