import { SyncEventType } from './sync-event-type';

/**
 * Base structure for all BroadcastChannel messages
 */
export interface SyncEvent {
  /** Event type identifier */
  type: SyncEventType;

  /** Event payload (type-specific) */
  payload: unknown;

  /** Unix timestamp when event was created */
  timestamp: number;

  /** Game session ID (GameState.sessionId) at the time of sending; '' when unknown */
  sessionId: string;

  /**
   * Identifier of the sending tab's host instance (random per page load).
   * Boards follow exactly one hostId and ignore state from any other. '' for boards.
   */
  hostId: string;
}
