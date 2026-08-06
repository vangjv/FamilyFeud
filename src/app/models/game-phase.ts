/**
 * High-level game state phases
 */
export enum GamePhase {
  /** Initial setup: configuring teams, loading questions */
  SETUP = 'SETUP',

  /** Question loaded but face-off not started */
  QUESTION_LOADED = 'QUESTION_LOADED',

  /** Face-off in progress (buzzer system active) */
  FACE_OFF = 'FACE_OFF',

  /** Face-off complete, waiting for Play/Pass decision */
  DECISION = 'DECISION',

  /** Round in play, answers being revealed */
  PLAYING = 'PLAYING',

  /** Opposing team has one opportunity to steal the round */
  STEAL = 'STEAL',

  /** Round ended, points awarded */
  ROUND_ENDED = 'ROUND_ENDED',

  /** All scheduled rounds are complete and the winner is announced */
  GAME_OVER = 'GAME_OVER',
}
