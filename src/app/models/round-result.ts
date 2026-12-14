/**
 * Outcome of a scored round. Present on the round from the moment points are
 * awarded (GamePhase.ROUND_ENDED) until the round is cleared.
 */
export interface RoundResult {
  /** Team that received the points */
  teamId: 'A' | 'B';

  /** Round bank before the multiplier */
  basePoints: number;

  /** Multiplier applied to the bank */
  multiplier: number;

  /** Points actually added to the team total (basePoints × multiplier) */
  points: number;

  /**
   * 'stolen'   – the opposing team stole the bank after three strikes
   * 'defended' – the steal attempt missed, the playing team kept the bank
   * null       – awarded during normal play, no steal involved
   */
  viaSteal: 'stolen' | 'defended' | null;
}
