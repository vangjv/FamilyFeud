import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { SyncEvent } from '../models/sync-event';
import { SyncEventType } from '../models/sync-event-type';
import { GameState } from '../models/game-state';
import { ConnectionInfo, ConnectionStatus } from '../models/connection-status';

/**
 * Service that manages Host ↔ Board synchronization using BroadcastChannel API.
 * Host is the sender (single source of truth).
 * Board is the receiver (read-only subscriber).
 */
@Injectable({
  providedIn: 'root',
})
export class SyncService implements OnDestroy {
  private readonly CHANNEL_NAME = 'family-feud-sync';
  private readonly HEARTBEAT_INTERVAL = 5000; // 5 seconds
  private readonly HEARTBEAT_TIMEOUT = 10000; // 10 seconds

  private channel: BroadcastChannel | null = null;
  private isHost = false;
  private heartbeatInterval: any = null;
  private monitoringInterval: any = null;

  // Observable for incoming sync events (Board subscribes to this)
  private incomingEventsSubject = new Subject<SyncEvent>();
  public incomingEvents$: Observable<SyncEvent> =
    this.incomingEventsSubject.asObservable();

  // Observable for connection status (Board uses this)
  private connectionStatusSubject = new BehaviorSubject<ConnectionInfo>({
    status: 'disconnected',
    lastHeartbeat: null,
    latency: null,
  });
  public connectionStatus$: Observable<ConnectionInfo> =
    this.connectionStatusSubject.asObservable();

  constructor() {
    // Check if BroadcastChannel is supported
    if (typeof BroadcastChannel === 'undefined') {
      console.error('BroadcastChannel API is not supported in this browser');
      this.connectionStatusSubject.next({
        status: 'error',
        lastHeartbeat: null,
        latency: null,
      });
    }
  }

  /**
   * Initializes the sync service as the Host (sender)
   * @param sessionId The current game session ID
   */
  initializeHost(sessionId: string): void {
    if (typeof BroadcastChannel === 'undefined') {
      console.error('[SyncService] BroadcastChannel not available');
      return;
    }

    this.isHost = true;
    this.channel = new BroadcastChannel(this.CHANNEL_NAME);
    console.log('[SyncService] Host BroadcastChannel created:', this.CHANNEL_NAME);

    // Listen for STATE_REQUEST from Board
    this.channel.onmessage = (event: MessageEvent) => {
      const syncEvent = event.data as SyncEvent;
      console.log('[SyncService] Host received event:', syncEvent.type);

      if (syncEvent.type === SyncEventType.STATE_REQUEST) {
        // Board is requesting current state - will be handled by component
        this.incomingEventsSubject.next(syncEvent);
      }
    };

    // Start sending heartbeats
    this.startHeartbeat(sessionId);

    console.log('[SyncService] Host initialized with sessionId:', sessionId);
  }

  /**
   * Initializes the sync service as the Board (receiver)
   */
  initializeBoard(): void {
    if (typeof BroadcastChannel === 'undefined') {
      console.error('[SyncService] BroadcastChannel not available');
      this.connectionStatusSubject.next({
        status: 'error',
        lastHeartbeat: null,
        latency: null,
      });
      return;
    }

    this.isHost = false;
    this.channel = new BroadcastChannel(this.CHANNEL_NAME);
    console.log('[SyncService] Board BroadcastChannel created:', this.CHANNEL_NAME);

    // Listen for all events from Host
    this.channel.onmessage = (event: MessageEvent) => {
      const syncEvent = event.data as SyncEvent;
      console.log('[SyncService] Board received event:', syncEvent.type, syncEvent);

      // Update last heartbeat timestamp if this is a heartbeat
      if (syncEvent.type === SyncEventType.HEARTBEAT) {
        const currentStatus = this.connectionStatusSubject.value;
        this.connectionStatusSubject.next({
          ...currentStatus,
          status: 'connected',
          lastHeartbeat: Date.now(),
        });
        console.log('[SyncService] Board heartbeat received, status: connected');
      }

      // Emit to subscribers
      this.incomingEventsSubject.next(syncEvent);
    };

    // Start monitoring heartbeats
    this.startHeartbeatMonitoring();

    // Request initial state from Host
    this.requestState();

    console.log('[SyncService] Board initialized and STATE_REQUEST sent');
  }

  private currentSessionId: string = '';

  /**
   * Sets the current session ID for event broadcasting
   * @param sessionId The session ID
   */
  setSessionId(sessionId: string): void {
    this.currentSessionId = sessionId;
  }

  /**
   * Sends a sync event to the other window
   * @param type The event type
   * @param payload The event payload
   */
  sendEvent(type: SyncEventType, payload: any): void {
    if (!this.channel) {
      console.error('[SyncService] Cannot send event - sync service not initialized');
      return;
    }

    // Get session ID from payload if it's a GameState, otherwise use current session
    const sessionId =
      payload && typeof payload === 'object' && 'sessionId' in payload
        ? payload.sessionId
        : this.currentSessionId;

    const event: SyncEvent = {
      type,
      payload,
      timestamp: Date.now(),
      sessionId,
    };

    // Always log sync events for debugging
    console.log(`[SyncService] ${this.isHost ? 'Host' : 'Board'} sending event:`, {
      type: SyncEventType[type],
      sessionId,
      timestamp: new Date(event.timestamp).toISOString(),
      payloadSize: JSON.stringify(payload).length
    });

    this.channel.postMessage(event);
    console.log(`[SyncService] Event posted to channel:`, type);
  }

  /**
   * Check if running in production mode
   */
  private isProduction(): boolean {
    // Simple check for development vs production
    return typeof (window as any).Zone === 'undefined' ||
           !(window as any).location.hostname.includes('localhost');
  }

  /**
   * Sends a full state update to Board
   * @param state The current game state
   */
  sendStateUpdate(state: GameState): void {
    this.sendEvent(SyncEventType.STATE_UPDATE, state);
  }

  /**
   * Requests current state from Host (Board only)
   */
  requestState(): void {
    if (this.isHost) {
      console.warn('Host should not request state');
      return;
    }

    this.sendEvent(SyncEventType.STATE_REQUEST, {});
    console.log('[SyncService] State requested from Host');
  }

  /**
   * Starts sending periodic heartbeat events (Host only)
   * @param sessionId The current session ID
   */
  private startHeartbeat(sessionId: string): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    this.heartbeatInterval = setInterval(() => {
      this.sendEvent(SyncEventType.HEARTBEAT, { sessionId });
    }, this.HEARTBEAT_INTERVAL);
  }

  /**
   * Stops sending heartbeat events
   */
  stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Monitors incoming heartbeats and updates connection status (Board only)
   */
  private startHeartbeatMonitoring(): void {
    // Clear existing interval if any
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }

    this.monitoringInterval = setInterval(() => {
      const currentStatus = this.connectionStatusSubject.value;
      const now = Date.now();

      if (currentStatus.lastHeartbeat) {
        const timeSinceLastHeartbeat = now - currentStatus.lastHeartbeat;

        if (timeSinceLastHeartbeat > this.HEARTBEAT_TIMEOUT) {
          // Connection lost
          this.connectionStatusSubject.next({
            ...currentStatus,
            status: 'disconnected',
          });
        }
      }
    }, 1000); // Check every second
  }

  /**
   * Cleans up resources when service is destroyed
   */
  ngOnDestroy(): void {
    this.stopHeartbeat();

    // Clear monitoring interval
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
  }
}
