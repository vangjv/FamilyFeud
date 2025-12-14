/**
 * Tracks whether a specific answer has been revealed during a round
 */
export interface AnswerState {
  /** Reference to answer ID from question */
  answerId: string;

  /** Whether this answer has been revealed */
  revealed: boolean;

  /** Unix timestamp when revealed (null if not revealed) */
  revealedAt: number | null;
}
