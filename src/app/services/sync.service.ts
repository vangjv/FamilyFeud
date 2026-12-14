import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { SyncEvent } from '../models/sync-event';
import { SyncEventType } from '../models/sync-event-type';
import { GameState } from '../models/game-state';
import { ConnectionInfo } from '../models/connection-status';

/**
 * Host ↔ Board synchronisation over BroadcastChannel ('family-feud-sync').
 *
 * State travels ONLY as full snapshots (STATE_UPDATE) from the active host.
 *
 * Every message carries `hostId`, a random id of the sending host tab
 * (new on every page load; '' for boards). Rules:
 *
 *  Host side
 *  - Only the ACTIVE host tab has a host channel open (see HostSessionService).
 *    A standby tab has no channel and therefore cannot broadcast.
 *  - On becoming active the host sends HOST_HELLO, then a STATE_UPDATE, then a
 *    HEARTBEAT every 5 s. It answers STATE_REQUEST with a STATE_UPDATE.
 *  - HOST_TAKEOVER_REQUEST / HOST_PROBE from other host tabs are forwarded on
 *    `incomingEvents$` for HostSessionService.
 *
 *  Board side
 *  - The board follows exactly one hostId.
 *  - HOST_HELLO always switches the board to the sender (a hello is only sent by
 *    the tab that holds the host lock).
 *  - With no followed host yet (board just opened/reloaded), the first
 *    STATE_UPDATE or HEARTBEAT adopts its sender.
 *  - STATE_UPDATE / HEARTBEAT from any other hostId are ignored — unless the
 *    followed host has timed out (no message for 10 s), in which case the sender is
 *    adopted and a fresh STATE_REQUEST is sent.
 *  - Any accepted STATE_UPDATE or HEARTBEAT marks the board 'connected'. When a
 *    heartbeat arrives while 'disconnected', the board re-requests state.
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
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private monitoringInterval: ReturnType<typeof setInterval> | null = null;

  /** Random id of this tab's host instance. */
  readonly hostId = `host_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;

  /** Board only: the host this board is following (null until one is adopted). */
  private followedHostId: string | null = null;

  private currentSessionId = '';

  private incomingEventsSubject = new Subject<SyncEvent>();
  /**
   * Board: accepted STATE_UPDATE / HEARTBEAT / HOST_HELLO events from the followed host.
   * Host: STATE_REQUEST, HOST_TAKEOVER_REQUEST and HOST_PROBE events.
   */
  public incomingEvents$: Observable<SyncEvent> = this.incomingEventsSubject.asObservable();

  private connectionStatusSubject = new BehaviorSubject<ConnectionInfo>({
    status: 'disconnected',
    lastHeartbeat: null,
    latency: null,
  });
  /** Board connection status. `lastHeartbeat` is the time of the last accepted host message. */
  public connectionStatus$: Observable<ConnectionInfo> =
    this.connectionStatusSubject.asObservable();

  constructor() {
    if (!this.isSupported()) {
      console.error('BroadcastChannel API is not supported in this browser');
      this.setError();
    }
  }

  private isSupported(): boolean {
    return typeof BroadcastChannel !== 'undefined';
  }

  private setError(): void {
    this.connectionStatusSubject.next({ status: 'error', lastHeartbeat: null, latency: null });
  }

  /** True while this tab has an open host channel (i.e. is the active host). */
  get isHostActive(): boolean {
    return this.isHost && this.channel !== null;
  }

  /**
   * Opens the channel as the ACTIVE host: announces itself (HOST_HELLO) and starts
   * heartbeats. Call only from the tab that holds the host lock.
   */
  initializeHost(sessionId = ''): void {
    if (!this.isSupported()) {
      console.error('[SyncService] BroadcastChannel not available');
      return;
    }

    this.closeChannel();
    this.isHost = true;
    this.currentSessionId = sessionId;
    this.channel = new BroadcastChannel(this.CHANNEL_NAME);

    this.channel.onmessage = (event: MessageEvent) => {
      const syncEvent = event.data as SyncEvent;
      if (!syncEvent || syncEvent.hostId === this.hostId) {
        return;
      }
      if (
        syncEvent.type === SyncEventType.STATE_REQUEST ||
        syncEvent.type === SyncEventType.HOST_TAKEOVER_REQUEST ||
        syncEvent.type === SyncEventType.HOST_PROBE
      ) {
        this.incomingEventsSubject.next(syncEvent);
      }
    };

    this.sendEvent(SyncEventType.HOST_HELLO, {});
    this.heartbeatInterval = setInterval(() => {
      this.sendEvent(SyncEventType.HEARTBEAT, {});
    }, this.HEARTBEAT_INTERVAL);
  }

  /**
   * Closes the host channel and stops heartbeats. After this the tab cannot
   * broadcast anything (standby).
   */
  shutdownHost(): void {
    if (this.isHost) {
      this.closeChannel();
      this.isHost = false;
    }
  }

  /**
   * Posts a one-off control message from a tab that is NOT the active host
   * (HOST_TAKEOVER_REQUEST / HOST_PROBE) and, optionally, waits for a reply type.
   *
   * @returns true when `awaitReply` was received within `timeoutMs`; false otherwise
   */
  postControl(
    type: SyncEventType.HOST_TAKEOVER_REQUEST | SyncEventType.HOST_PROBE,
    awaitReply?: SyncEventType,
    timeoutMs = 300
  ): Promise<boolean> {
    if (!this.isSupported()) {
      return Promise.resolve(false);
    }

    const channel = new BroadcastChannel(this.CHANNEL_NAME);
    const event: SyncEvent = {
      type,
      payload: {},
      timestamp: Date.now(),
      sessionId: this.currentSessionId,
      hostId: this.hostId,
    };

    return new Promise<boolean>((resolve) => {
      if (!awaitReply) {
        channel.postMessage(event);
        channel.close();
        resolve(false);
        return;
      }

      const timer = setTimeout(() => {
        channel.close();
        resolve(false);
      }, timeoutMs);
      channel.onmessage = (message: MessageEvent) => {
        if ((message.data as SyncEvent)?.type === awaitReply) {
          clearTimeout(timer);
          channel.close();
          resolve(true);
        }
      };
      channel.postMessage(event);
    });
  }

  /**
   * Initializes the sync service as the Board (receiver)
   */
  initializeBoard(): void {
    if (!this.isSupported()) {
      console.error('[SyncService] BroadcastChannel not available');
      this.setError();
      return;
    }

    this.closeChannel();
    this.isHost = false;
    this.followedHostId = null;
    this.channel = new BroadcastChannel(this.CHANNEL_NAME);

    this.channel.onmessage = (event: MessageEvent) => {
      const syncEvent = event.data as SyncEvent;
      if (syncEvent) {
        this.handleBoardMessage(syncEvent);
      }
    };

    this.startHeartbeatMonitoring();
    this.requestState();
  }

  private handleBoardMessage(event: SyncEvent): void {
    const fromHost =
      event.type === SyncEventType.STATE_UPDATE ||
      event.type === SyncEventType.HEARTBEAT ||
      event.type === SyncEventType.HOST_HELLO;
    if (!fromHost || !event.hostId) {
      return;
    }

    const status = this.connectionStatusSubject.value;
    let adopted = false;

    if (event.type === SyncEventType.HOST_HELLO) {
      // Only the tab holding the host lock says hello: always follow it.
      this.followedHostId = event.hostId;
    } else if (this.followedHostId === null) {
      this.followedHostId = event.hostId;
    } else if (event.hostId !== this.followedHostId) {
      if (status.status !== 'disconnected') {
        // A second host while ours is alive: never let it overwrite the board.
        console.warn('[SyncService] Ignored', event.type, 'from non-followed host', event.hostId);
        return;
      }
      this.followedHostId = event.hostId;
      adopted = true;
    }

    const wasDisconnected = status.status !== 'connected';
    this.connectionStatusSubject.next({
      ...status,
      status: 'connected',
      lastHeartbeat: Date.now(),
    });

    this.incomingEventsSubject.next(event);

    // Heartbeats resumed after a gap (or we switched host): make sure we are current.
    if (event.type === SyncEventType.HEARTBEAT && (wasDisconnected || adopted)) {
      this.requestState();
    }
  }

  /**
   * Sets the game session ID stamped on outgoing events
   */
  setSessionId(sessionId: string): void {
    this.currentSessionId = sessionId;
  }

  /**
   * Sends an event on the open channel. No-op (with a warning) when this tab has no
   * open channel — e.g. a standby host.
   */
  sendEvent(type: SyncEventType, payload: unknown): void {
    if (!this.channel) {
      console.warn('[SyncService] Not sending', type, '- no open channel');
      return;
    }

    const event: SyncEvent = {
      type,
      payload,
      timestamp: Date.now(),
      sessionId: this.currentSessionId,
      hostId: this.isHost ? this.hostId : '',
    };

    this.channel.postMessage(event);
  }

  /**
   * Sends a full state snapshot to the board (active host only)
   */
  sendStateUpdate(state: GameState): void {
    if (!this.isHostActive) {
      return;
    }
    this.currentSessionId = state.sessionId;
    this.sendEvent(SyncEventType.STATE_UPDATE, state);
  }

  /**
   * Requests current state from Host (Board only)
   */
  requestState(): void {
    if (this.isHost) {
      console.warn('[SyncService] Host should not request state');
      return;
    }

    this.sendEvent(SyncEventType.STATE_REQUEST, {});
  }

  /**
   * Monitors incoming host messages and updates connection status (Board only)
   */
  private startHeartbeatMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }

    this.monitoringInterval = setInterval(() => {
      const currentStatus = this.connectionStatusSubject.value;
      if (
        currentStatus.status === 'connected' &&
        currentStatus.lastHeartbeat &&
        Date.now() - currentStatus.lastHeartbeat > this.HEARTBEAT_TIMEOUT
      ) {
        this.connectionStatusSubject.next({ ...currentStatus, status: 'disconnected' });
      }
    }, 1000);
  }

  private closeChannel(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    if (this.channel) {
      this.channel.onmessage = null;
      this.channel.close();
      this.channel = null;
    }
  }

  ngOnDestroy(): void {
    this.closeChannel();
  }
}
