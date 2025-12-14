/**
 * Represents one of the two competing teams with configuration and scoring data
 */
export interface Team {
  /** Unique team identifier ('A' or 'B') */
  id: 'A' | 'B';

  /** Team name (editable at any time) */
  name: string;

  /** Total points accumulated across all rounds */
  totalScore: number;

  /** Assigned keyboard key for buzzer (single character or key name) */
  buzzerKey: string;
}
