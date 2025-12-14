import { SyncEventType } from './sync-event-type';

/**
 * Base structure for all Host → Board synchronization messages
 */
export interface SyncEvent {
  /** Event type identifier */
  type: SyncEventType;

  /** Event payload (type-specific) */
  payload: any;

  /** Unix timestamp when event was created */
  timestamp: number;

  /** Session ID for verification */
  sessionId: string;
}
