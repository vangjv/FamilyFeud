import { ErrorHandler, Injectable, Injector } from '@angular/core';

/**
 * Global error handler.
 *
 * Unhandled errors are always logged. On the host console they are also shown as
 * a non-blocking snackbar; the audience-facing board (/board) never shows them.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  constructor(private injector: Injector) {}

  handleError(error: unknown): void {
    console.error('Global error caught:', error);

    if (this.isBoardWindow()) {
      return;
    }

    // Loaded on demand so the snackbar code stays out of the initial (board) bundle.
    const message = this.getUserFriendlyMessage(error);
    import('./host-notification.service')
      .then(({ HostNotificationService }) =>
        this.injector.get(HostNotificationService).error(message)
      )
      .catch((notifyError) =>
        console.error('[GlobalErrorHandler] Could not notify host', notifyError)
      );
  }

  private isBoardWindow(): boolean {
    return typeof location !== 'undefined' && location.pathname.startsWith('/board');
  }

  /**
   * Convert technical error to user-friendly message
   */
  private getUserFriendlyMessage(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error ?? '');

    if (message.includes('BroadcastChannel')) {
      return 'Connection error: unable to synchronize with the board window. Reopen the board.';
    }

    if (message.includes('localStorage') || message.includes('QuotaExceeded')) {
      return 'Storage error: the game could not be saved in this browser.';
    }

    return 'Something went wrong. The game state is unchanged — try the action again.';
  }
}
