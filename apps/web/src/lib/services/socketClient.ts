// ==============================================================================
// CLIENTE WEBSOCKET EN TIEMPO REAL (PARTYSOCKET CON RECONEXIÓN AUTOMÁTICA)
// Encapsula la conexión contra PartyKit, la medición periódica de latencia (ping)
// y el despacho tipado de mensajes ClientMessage <-> ServerMessage.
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

/** Obtiene el host de PartyKit desde variables públicas o usa el servidor local por defecto */
function resolvePartyHost(): string {
  const configured = env.PUBLIC_PARTYKIT_HOST;
  return configured && configured.trim().length > 0 ? configured.trim() : '127.0.0.1:1999';
}

export class RoomSocketClient {
  private socket: PartySocket | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private hasOpenedOnce = false;
  private readonly callbacks: RoomSocketCallbacks;

  constructor(callbacks: RoomSocketCallbacks) {
    this.callbacks = callbacks;
  }

  /** Abre la conexión WebSocket hacia una sala específica en PartyKit */
  public connect(roomId: string, onOpenHandshake: () => void): void {
    this.disconnect();
    this.hasOpenedOnce = false;
    this.callbacks.onStatusChange('CONNECTING');

    const socket = new PartySocket({
      host: resolvePartyHost(),
      room: roomId.toLowerCase()
    });

    socket.addEventListener('open', () => {
      this.hasOpenedOnce = true;
      this.callbacks.onStatusChange('CONNECTED');
      // Ejecutar handshake JOIN_ROOM en cada conexión o reconexión automática
      onOpenHandshake();
      this.startPingLoop();
    });

    socket.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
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
    });

    socket.addEventListener('close', () => {
      this.stopPingLoop();
      if (this.socket) {
        this.callbacks.onStatusChange(this.hasOpenedOnce ? 'RECONNECTING' : 'DISCONNECTED');
      }
    });

    this.socket = socket;
  }

  /** Envía un mensaje tipado al servidor si el socket se encuentra abierto */
  public send(message: ClientMessage): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify(message));
  }

  /** Cierra ordenadamente el WebSocket y detiene el monitoreo de latencia */
  public disconnect(): void {
    this.stopPingLoop();
    if (this.socket) {
      const target = this.socket;
      this.socket = null;
      target.close();
    }
    this.callbacks.onStatusChange('DISCONNECTED');
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    // Enviar primer ping inmediato y luego cada 5 segundos
    this.send({ type: 'PING', clientTimestamp: Date.now() });
    this.pingInterval = setInterval(() => {
      this.send({ type: 'PING', clientTimestamp: Date.now() });
    }, 5000);
  }

  private stopPingLoop(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }
}
