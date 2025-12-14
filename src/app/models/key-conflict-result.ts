/**
 * Result of checking for buzzer key conflicts
 */
export interface KeyConflictResult {
  /** Whether keys conflict */
  hasConflict: boolean;

  /** Conflicting key (null if no conflict) */
  conflictingKey: string | null;

  /** Warning message for UI */
  message: string | null;
}
