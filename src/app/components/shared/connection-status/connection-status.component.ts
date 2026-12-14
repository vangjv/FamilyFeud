import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ConnectionInfo } from '../../../models/connection-status';

/**
 * Displays connection status indicator for Board window.
 * Shows "Connected", "Disconnected", "Reconnecting", or "Error" based on
 * heartbeat monitoring from the Host window.
 */
@Component({
  selector: 'app-connection-status',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="connection-status" [ngClass]="connectionInfo.status">
      <span class="status-indicator">●</span>
      <span class="status-text">{{ getStatusText() }}</span>
      <span class="heartbeat-info" *ngIf="showHeartbeatTime()">
        Last: {{ getTimeSinceLastHeartbeat() }}
      </span>
    </div>
  `,
  styles: [
    `
      .connection-status {
        display: inline-flex;
        align-items: center;
        gap: calc(7 * var(--u, 1px));
        padding: calc(5 * var(--u, 1px)) calc(12 * var(--u, 1px));
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.18);
        background: rgba(7, 13, 31, 0.72);
        color: var(--ff-text, #f2f5ff);
        font-size: calc(13 * var(--u, 1px));
        font-weight: 600;
        letter-spacing: 0.02em;
        opacity: 0.85;
      }

      .status-indicator {
        font-size: calc(12 * var(--u, 1px));
        line-height: 1;
      }

      .heartbeat-info {
        font-weight: 400;
        opacity: 0.7;
      }

      .connected .status-indicator {
        color: var(--ff-green, #2fbf71);
      }

      .disconnected {
        border-color: var(--ff-red, #e5383b);
        opacity: 1;
      }

      .disconnected .status-indicator,
      .error .status-indicator {
        color: var(--ff-red, #e5383b);
      }

      .reconnecting .status-indicator {
        color: var(--ff-gold, #f5c518);
        animation: blink 1s ease-in-out infinite;
      }

      @keyframes blink {
        50% {
          opacity: 0.3;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .reconnecting .status-indicator {
          animation: none;
        }
      }
    `,
  ],
})
export class ConnectionStatusComponent {
  @Input() connectionInfo: ConnectionInfo = {
    status: 'disconnected',
    lastHeartbeat: null,
    latency: null,
  };

  /**
   * Returns human-readable status text
   */
  getStatusText(): string {
    switch (this.connectionInfo.status) {
      case 'connected':
        return 'Connected';
      case 'disconnected':
        return 'Host window required';
      case 'reconnecting':
        return 'Reconnecting...';
      case 'error':
        return 'Error: BroadcastChannel not supported';
      default:
        return 'Unknown';
    }
  }

  /**
   * Returns whether to show heartbeat time
   */
  showHeartbeatTime(): boolean {
    return (
      this.connectionInfo.status === 'connected' &&
      this.connectionInfo.lastHeartbeat !== null
    );
  }

  /**
   * Returns time since last heartbeat in human-readable format
   */
  getTimeSinceLastHeartbeat(): string {
    if (!this.connectionInfo.lastHeartbeat) {
      return '';
    }

    const seconds = Math.floor(
      (Date.now() - this.connectionInfo.lastHeartbeat) / 1000
    );

    if (seconds < 1) {
      return 'just now';
    } else if (seconds < 60) {
      return `${seconds}s ago`;
    } else {
      const minutes = Math.floor(seconds / 60);
      return `${minutes}m ago`;
    }
  }
}
