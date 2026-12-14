/**
 * Result of a host action on the game state. Guard failures never throw:
 * they return `ok: false` with a human-readable reason.
 */
export interface ActionResult {
  ok: boolean;
  /** Human-readable reason when ok is false */
  error?: string;
}

export const OK: ActionResult = Object.freeze({ ok: true });
