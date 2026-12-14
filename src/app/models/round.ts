import { Question } from './question';
import { AnswerState } from './answer-state';
import { FaceOffResult } from './face-off-result';
import { RoundPhase } from './round-phase';
import { RoundResult } from './round-result';

/**
 * A single question round including face-off, answer reveals, strikes, and scoring
 */
export interface Round {
  /** Associated question being played */
  question: Question;

  /** Current phase of this round */
  phase: RoundPhase;

  /** State of each answer (revealed/hidden) */
  answerStates: AnswerState[];

  /** Face-off result (null until face-off complete) */
  faceOff: FaceOffResult | null;

  /**
   * True while the host's keyboard buzzers are armed for this round's face-off.
   * Maintained by GameStateService; always false after a host reload or an undo
   * (the host re-opens them), and false in every phase other than FACE_OFF.
   */
  buzzersOpen: boolean;

  /** Team decision after winning face-off (null until decided) */
  decision: 'PLAY' | 'PASS' | null;

  /** Team currently playing the round (null until face-off resolved) */
  playingTeam: 'A' | 'B' | null;

  /** Number of strikes accumulated (0-3) */
  strikeCount: number;

  /**
   * Wrong answers given during the face-off / decision. Purely presentational
   * (a counter the board can flash an X for); never counts toward the three strikes.
   */
  faceOffMisses: number;

  /** Team with the current steal opportunity after three strikes */
  stealTeam: 'A' | 'B' | null;

  /** Total points accumulated in this round (the "bank", before the multiplier) */
  roundPoints: number;

  /** Multiplier applied when this round is awarded */
  multiplier: number;

  /** True for a sudden-death tiebreak round (always ×1) */
  isTiebreak: boolean;

  /** True when the question was taken from the queue (discarding puts it back) */
  fromQueue: boolean;

  /** Set when the round has been scored; null while the round is still live */
  roundResult: RoundResult | null;
}
