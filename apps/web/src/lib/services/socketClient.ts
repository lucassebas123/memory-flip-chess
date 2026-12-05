// ==============================================================================
// CLIENTE WEBSOCKET EN TIEMPO REAL (PARTYSOCKET -> PARTYSERVER CLOUDFLARE)
// Conecta al binding "main" (/parties/main/:room) leyendo PUBLIC_PARTYKIT_HOST
// desde $env/dynamic/public para funcionar tanto en local (8787) como en Vercel.
// ==============================================================================

import { env } from '$env/dynamic/public';
import PartySocket from 'partysocket';
import type { ClientMessage, ServerMessage } from '@memory-flip-chess/shared';

export type SocketConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'RECONNECTING';

export interface RoomSocketCallbacks {
  onServerMessage: (message: ServerMessage) => void;
  onStatusChange: (status: SocketConnectionStatus) => void;
  onLatencyUpdate: (latencyMs: number) => void;
}

/** Obtiene el host de PartyServer desde variables públicas o usa wrangler dev (8787) */
function resolvePartyHost(): string {
  const configured = env.PUBLIC_PARTYKIT_HOST?.trim();
  if (configured !== undefined && configured.length > 0) {
    return configured.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  }
  return '127.0.0.1:8787';
}

export class RoomSocketClient {
  private socket: PartySocket | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private hasOpenedOnce = false;
  private readonly callbacks: RoomSocketCallbacks;

  constructor(callbacks: RoomSocketCallbacks) {
    this.callbacks = callbacks;
  }

  /** Abre la conexión WebSocket hacia una sala aislada en PartyServer */
  public connect(roomId: string, onOpenHandshake: () => void): void {
    this.disconnect();
    this.hasOpenedOnce = false;
    this.callbacks.onStatusChange('CONNECTING');

    const socket = new PartySocket({
      host: resolvePartyHost(),
      party: 'main',
      room: roomId.toLowerCase()
    });

    socket.addEventListener('open', () => {
      this.hasOpenedOnce = true;
      this.callbacks.onStatusChange('CONNECTED');
      onOpenHandshake();
      this.startPingLoop();
    });

    socket.addEventListener('message', (event) => {
      if (typeof event.data === 'string') {
        try {
          const parsed = JSON.parse(event.data) as ServerMessage;
          if (parsed.type === 'PONG') {
            const rtt = Math.max(1, Date.now() - parsed.clientTimestamp);
            this.callbacks.onLatencyUpdate(rtt);
            return;
          }
          this.callbacks.onServerMessage(parsed);
        } catch {
          // Ignorar tramas corruptas sin romper la sesión activa
        }
      }
    });

    socket.addEventListener('close', () => {
      this.stopPingLoop();
      if (this.socket !== null) {
        this.callbacks.onStatusChange(this.hasOpenedOnce ? 'RECONNECTING' : 'DISCONNECTED');
      }
    });

    this.socket = socket;
  }

  /** Envía un mensaje tipado al servidor si el socket se encuentra abierto */
  public send(message: ClientMessage): void {
    if (this.socket === null || Object.is(this.socket.readyState, WebSocket.OPEN) === false) {
      return;
    }
    this.socket.send(JSON.stringify(message));
  }

  /** Cierra ordenadamente el WebSocket y detiene el monitoreo de latencia */
  public disconnect(): void {
    this.stopPingLoop();
    if (this.socket !== null) {
      const target = this.socket;
      this.socket = null;
      target.close();
    }
    this.callbacks.onStatusChange('DISCONNECTED');
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.send({ type: 'PING', clientTimestamp: Date.now() });
    this.pingInterval = setInterval(() => {
      this.send({ type: 'PING', clientTimestamp: Date.now() });
    }, 5000);
  }

  private stopPingLoop(): void {
    if (this.pingInterval !== null) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }
}
