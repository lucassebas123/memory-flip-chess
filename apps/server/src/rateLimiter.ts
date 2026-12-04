// ==============================================================================
// LIMITADOR DE VELOCIDAD POR VENTANA DESLIZANTE (PROTECCIÓN ANTI-BOTS / SPAM)
// Restringe la cantidad máxima de mensajes WebSocket por segundo que puede
// emitir una misma conexión antes de ser rechazada con RATE_LIMITED.
// ==============================================================================

export class ConnectionRateLimiter {
  private readonly maxEventsPerWindow: number;
  private readonly windowMs: number;
  private readonly timestampsByConn = new Map<string, number[]>();

  /**
   * @param maxEventsPerWindow Máximo de mensajes permitidos dentro de la ventana
   * @param windowMs Duración de la ventana deslizante en milisegundos (por defecto 1000 ms)
   */
  constructor(maxEventsPerWindow = 10, windowMs = 1000) {
    this.maxEventsPerWindow = maxEventsPerWindow;
    this.windowMs = windowMs;
  }

  /**
   * Evalúa si una conexión tiene permitido procesar un nuevo evento en este instante.
   * Devuelve true si está dentro del límite, o false si excedió la cuota permitida.
   */
  public allow(connectionId: string, nowMs: number = Date.now()): boolean {
    const cutoff = nowMs - this.windowMs;
    const history = this.timestampsByConn.get(connectionId) ?? [];

    // Purga marcas de tiempo fuera de la ventana activa
    const recent = history.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxEventsPerWindow) {
      this.timestampsByConn.set(connectionId, recent);
      return false;
    }

    recent.push(nowMs);
    this.timestampsByConn.set(connectionId, recent);
    return true;
  }

  /** Libera la memoria asociada a una conexión cuando el socket se cierra */
  public release(connectionId: string): void {
    this.timestampsByConn.delete(connectionId);
  }
}
