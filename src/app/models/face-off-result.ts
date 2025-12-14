/**
 * Captures the result of a face-off buzzer competition
 */
export interface FaceOffResult {
  /** Which team pressed buzzer first */
  winner: 'A' | 'B';

  /** Unix timestamp of winning buzzer press (milliseconds) */
  timestamp: number;

  /** Key that was pressed */
  keyPressed: string;
}
