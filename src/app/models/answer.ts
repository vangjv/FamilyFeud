/**
 * A single answer option with associated point value
 */
export interface Answer {
  /** Unique identifier within question */
  id: string;

  /** Answer text displayed when revealed */
  text: string;

  /** Point value awarded when this answer is revealed */
  points: number;
}
