/**
 * High-level game state phases.
 *
 * SETUP ─load→ QUESTION_LOADED ─open buzzers→ FACE_OFF ─buzz / give control→ DECISION
 *   ─play/pass→ PLAYING ─3rd strike→ STEAL
 * PLAYING/STEAL ─award / resolve steal→ ROUND_ENDED ─load next / clear→ QUESTION_LOADED / BETWEEN_ROUNDS
 * ROUND_ENDED (final round) ─finish game→ GAME_OVER ─start tiebreak (draw)→ BETWEEN_ROUNDS
 */
export enum GamePhase {
  /** Initial setup: no round has been loaded yet in this game */
  SETUP = 'SETUP',

  /** Question loaded but buzzers not opened yet */
  QUESTION_LOADED = 'QUESTION_LOADED',

  /** Face-off in progress (buzzers open, or waiting for the host to re-open them) */
  FACE_OFF = 'FACE_OFF',

  /** Face-off complete, waiting for Play/Pass decision */
  DECISION = 'DECISION',

  /** Round in play, answers being revealed */
  PLAYING = 'PLAYING',

  /** Opposing team has one opportunity to steal the round */
  STEAL = 'STEAL',

  /**
   * Round scored. The round (question, answers, strikes, roundResult) is kept so the
   * remaining answers can be shown; reveals in this phase never score.
   */
  ROUND_ENDED = 'ROUND_ENDED',

  /** No round loaded, at least one round already played, game not over */
  BETWEEN_ROUNDS = 'BETWEEN_ROUNDS',

  /** All scheduled rounds are complete and the winner is announced */
  GAME_OVER = 'GAME_OVER',
}
