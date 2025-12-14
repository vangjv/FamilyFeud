/**
 * Status of Host ↔ Board synchronization connection
 */
export type ConnectionStatus =
  | 'connected' // Receiving heartbeats, sync working
  | 'disconnected' // No Host detected
  | 'reconnecting' // Attempting to reconnect
  | 'error'; // BroadcastChannel unavailable or error

/**
 * Detailed connection information
 */
export interface ConnectionInfo {
  status: ConnectionStatus;
  lastHeartbeat: number | null; // Unix timestamp
  latency: number | null; // Milliseconds (if measurable)
}
