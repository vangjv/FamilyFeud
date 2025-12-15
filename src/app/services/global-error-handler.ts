import { ErrorHandler, Injectable, Injector } from '@angular/core';

/**
 * Global error handler for the Family Feud application
 * Per Phase 9 Task T161: Error boundary handling for graceful error display
 *
 * Catches unhandled errors and logs them appropriately.
 * In production, this could be extended to send errors to a logging service.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  constructor(private injector: Injector) {}

  handleError(error: Error): void {
    // Log error to console (in production, could send to logging service)
    console.error('Global error caught:', error);

    // In development, preserve stack trace
    if (typeof error.stack !== 'undefined') {
      console.error('Stack trace:', error.stack);
    }

    // Display user-friendly error message
    const errorMessage = this.getUserFriendlyMessage(error);
    this.displayErrorToUser(errorMessage);
  }

  /**
   * Convert technical error to user-friendly message
   */
  private getUserFriendlyMessage(error: Error): string {
    // Check for specific error types and provide friendly messages
    if (error.message.includes('BroadcastChannel')) {
      return 'Connection error: Unable to synchronize with Board window. Please refresh both windows.';
    }

    if (error.message.includes('localStorage')) {
      return 'Storage error: Unable to save settings. Please check your browser settings.';
    }

    if (error.message.includes('JSON')) {
      return 'Data error: Invalid question format detected. Please check your question file.';
    }

    // Default message for unknown errors
    return 'An unexpected error occurred. Please refresh the page and try again.';
  }

  /**
   * Display error message to user
   * In a production app, this would use a proper notification service
   */
  private displayErrorToUser(message: string): void {
    // For now, use console.error (visible in DevTools)
    // In a real implementation, would use a toast/snackbar service
    console.error('[User Message]', message);

    // Optionally show alert in development
    if (!this.isProduction()) {
      // Use setTimeout to avoid blocking the main thread
      setTimeout(() => {
        alert(`Error: ${message}`);
      }, 0);
    }
  }

  /**
   * Check if running in production mode
   */
  private isProduction(): boolean {
    // In Angular, check if zone.js is in production mode
    return typeof (window as any).Zone !== 'undefined' &&
           (window as any).Zone.current.name === 'angular';
  }
}
