/**
 * Detailed phase within a single round
 */
export enum RoundPhase {
  /** Round created, not yet started */
  SETUP = 'SETUP',

  /** Buzzer competition active */
  FACE_OFF = 'FACE_OFF',

  /** Waiting for Play/Pass choice */
  DECISION = 'DECISION',

  /** Answers being revealed, strikes accumulating */
  PLAYING = 'PLAYING',

  /** Opposing team may steal after the third strike */
  STEAL = 'STEAL',

  /** Round complete */
  ENDED = 'ENDED',
}
