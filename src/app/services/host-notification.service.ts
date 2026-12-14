import { Injectable, Injector, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

export type HostNotificationLevel = 'info' | 'warn' | 'error';

export interface HostNotification {
  level: HostNotificationLevel;
  message: string;
  /** Unix timestamp (ms) */
  at: number;
}

/**
 * Non-blocking host messages. Replaces every `alert()` in the app.
 *
 * Shows a MatSnackBar (bottom centre, `panelClass` `host-snackbar` +
 * `host-snackbar-<level>`) and also exposes the most recent message as a signal so
 * a component can render it inline instead of / as well as the snackbar.
 */
@Injectable({ providedIn: 'root' })
export class HostNotificationService {
  private readonly injector = inject(Injector);
  private snackBar: MatSnackBar | null = null;

  private readonly lastSignal = signal<HostNotification | null>(null);

  /** Most recent notification (never cleared automatically). */
  readonly last = this.lastSignal.asReadonly();

  /** Neutral confirmation, e.g. "Already in the queue". 3 s. */
  info(message: string): void {
    this.show('info', message, 3000);
  }

  /** A rejected action the host should notice. 5 s. */
  warn(message: string): void {
    this.show('warn', message, 5000);
  }

  /** Something failed. 8 s. */
  error(message: string): void {
    this.show('error', message, 8000);
  }

  private show(level: HostNotificationLevel, message: string, duration: number): void {
    this.lastSignal.set({ level, message, at: Date.now() });

    try {
      // Resolved lazily so the service can be created by the global ErrorHandler
      // before the overlay infrastructure exists.
      this.snackBar ??= this.injector.get(MatSnackBar);
      this.snackBar.open(message, 'Dismiss', {
        duration,
        horizontalPosition: 'center',
        verticalPosition: 'bottom',
        panelClass: ['host-snackbar', `host-snackbar-${level}`],
        politeness: level === 'info' ? 'polite' : 'assertive',
      });
    } catch (error) {
      console.warn('[HostNotification] Could not show snackbar:', message, error);
    }
  }
}
