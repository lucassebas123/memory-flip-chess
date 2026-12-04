// ==============================================================================
// CÁLCULO DE ELO DINÁMICO PARA PARTIDAS COMPETITIVAS ONLINE
// Utiliza K=32 para jugadores con menos de 30 partidas (calibración rápida)
// y K=16 para jugadores consolidados, evitando saltos bruscos de puntuación.
// ==============================================================================

export interface EloCalculationInput {
  playerElo: number;
  opponentElo: number;
  playerMatchesPlayed: number;
  /** Resultado numérico: 1 = Victoria, 0.5 = Empate, 0 = Derrota */
  actualScore: 1 | 0.5 | 0;
}

export interface EloCalculationResult {
  newElo: number;
  delta: number;
}

/** Calcula la variación y el nuevo puntaje Elo garantizando un piso mínimo de 100 */
export function calculateDynamicElo(input: EloCalculationInput): EloCalculationResult {
  const kFactor = input.playerMatchesPlayed < 30 ? 32 : 16;
  const expectedScore = 1 / (1 + Math.pow(10, (input.opponentElo - input.playerElo) / 400));
  const rawDelta = Math.round(kFactor * (input.actualScore - expectedScore));
  const newElo = Math.max(100, input.playerElo + rawDelta);

  return {
    newElo,
    delta: newElo - input.playerElo
  };
}
