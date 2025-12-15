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
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 16px;
        border-radius: 20px;
        font-size: 14px;
        font-weight: bold;
        transition: background-color 0.3s ease;
      }

      .status-indicator {
        font-size: 16px;
        line-height: 1;
      }

      .status-text {
        text-transform: capitalize;
      }

      .heartbeat-info {
        font-size: 12px;
        opacity: 0.8;
        margin-left: 4px;
      }

      /* Status-based styling */
      .connection-status.connected {
        background-color: rgba(76, 175, 80, 0.9);
        color: white;
      }

      .connection-status.connected .status-indicator {
        color: #c8e6c9;
        animation: pulse 2s ease-in-out infinite;
      }

      .connection-status.disconnected {
        background-color: rgba(244, 67, 54, 0.9);
        color: white;
      }

      .connection-status.disconnected .status-indicator {
        color: #ffcdd2;
      }

      .connection-status.reconnecting {
        background-color: rgba(255, 152, 0, 0.9);
        color: white;
      }

      .connection-status.reconnecting .status-indicator {
        color: #ffe0b2;
        animation: blink 1s ease-in-out infinite;
      }

      .connection-status.error {
        background-color: rgba(156, 39, 176, 0.9);
        color: white;
      }

      .connection-status.error .status-indicator {
        color: #e1bee7;
      }

      @keyframes pulse {
        0%, 100% {
          opacity: 1;
        }
        50% {
          opacity: 0.5;
        }
      }

      @keyframes blink {
        0%, 100% {
          opacity: 1;
        }
        50% {
          opacity: 0.3;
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
