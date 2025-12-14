/**
 * Represents a buzzer key press event during face-off
 */
export interface BuzzerEvent {
  /** Which team pressed the buzzer */
  teamId: 'A' | 'B';

  /** Unix timestamp of the press */
  timestamp: number;

  /** Key that was pressed */
  keyPressed: string;
}
