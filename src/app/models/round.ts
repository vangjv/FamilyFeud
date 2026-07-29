import { Question } from './question';
import { AnswerState } from './answer-state';
import { FaceOffResult } from './face-off-result';
import { RoundPhase } from './round-phase';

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

  /** Team decision after winning face-off (null until decided) */
  decision: 'PLAY' | 'PASS' | null;

  /** Team currently playing the round (null until face-off resolved) */
  playingTeam: 'A' | 'B' | null;

  /** Number of strikes accumulated (0-3) */
  strikeCount: number;

  /** Team with the current steal opportunity after three strikes */
  stealTeam: 'A' | 'B' | null;

  /** Total points accumulated in this round */
  roundPoints: number;

  /** Multiplier applied when this round is awarded */
  multiplier: number;
}
