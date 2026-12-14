/**
 * Message types exchanged on the BroadcastChannel.
 *
 * Host → Board:  STATE_UPDATE (full snapshot, the only state carrier), HEARTBEAT, HOST_HELLO
 * Board → Host:  STATE_REQUEST
 * Host ↔ Host:   HOST_TAKEOVER_REQUEST, HOST_PROBE, HOST_PRESENT
 */
export enum SyncEventType {
  /** Full game state snapshot. Sent on every host mutation and in reply to STATE_REQUEST. */
  STATE_UPDATE = 'STATE_UPDATE',

  /** Board requested current state (the active host replies with STATE_UPDATE) */
  STATE_REQUEST = 'STATE_REQUEST',

  /** Heartbeat from the active host to verify connection (sent every 5s) */
  HEARTBEAT = 'HEARTBEAT',

  /** A host tab has just become the active host; boards must follow its hostId from now on */
  HOST_HELLO = 'HOST_HELLO',

  /** A standby host tab asks the active host to release control */
  HOST_TAKEOVER_REQUEST = 'HOST_TAKEOVER_REQUEST',

  /** Fallback (no Web Locks): a starting host asks whether an active host exists */
  HOST_PROBE = 'HOST_PROBE',

  /** Fallback (no Web Locks): the active host answers a HOST_PROBE */
  HOST_PRESENT = 'HOST_PRESENT',
}
