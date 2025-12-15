import { Injectable, signal } from '@angular/core';
import { BoardSettings } from '../models/board-settings';

/**
 * BoardSettingsService manages display settings for the Board window.
 * Provides toggles for high contrast mode and large text mode to improve
 * visibility on different displays and for users with visual needs.
 *
 * Per User Story 6 (Priority P3): Accessibility and Display Options
 */
@Injectable({
  providedIn: 'root'
})
export class BoardSettingsService {
  // Signal-based reactive state for board settings
  private readonly _boardSettings = signal<BoardSettings>({
    highContrastMode: false,
    largeTextMode: false
  });

  // Public readonly signal for components to subscribe
  public readonly boardSettings = this._boardSettings.asReadonly();

  constructor() {
    // Load settings from localStorage if available
    this.loadSettings();
  }

  /**
   * Toggle high contrast mode on/off
   * High contrast: Light text on dark background for better visibility
   */
  toggleHighContrast(): void {
    const current = this._boardSettings();
    this._boardSettings.set({
      ...current,
      highContrastMode: !current.highContrastMode
    });
    this.saveSettings();
  }

  /**
   * Toggle large text mode on/off
   * Large text: Font size increased by 50%+ for distance viewing
   */
  toggleLargeText(): void {
    const current = this._boardSettings();
    this._boardSettings.set({
      ...current,
      largeTextMode: !current.largeTextMode
    });
    this.saveSettings();
  }

  /**
   * Get current board settings state
   */
  getBoardSettings(): BoardSettings {
    return this._boardSettings();
  }

  /**
   * Reset settings to defaults
   */
  resetSettings(): void {
    this._boardSettings.set({
      highContrastMode: false,
      largeTextMode: false
    });
    this.saveSettings();
  }

  /**
   * Save settings to localStorage for persistence
   */
  private saveSettings(): void {
    try {
      localStorage.setItem('family-feud-board-settings', JSON.stringify(this._boardSettings()));
    } catch (error) {
      console.warn('Failed to save board settings to localStorage:', error);
    }
  }

  /**
   * Load settings from localStorage
   */
  private loadSettings(): void {
    try {
      const saved = localStorage.getItem('family-feud-board-settings');
      if (saved) {
        const parsed = JSON.parse(saved) as BoardSettings;
        this._boardSettings.set(parsed);
      }
    } catch (error) {
      console.warn('Failed to load board settings from localStorage:', error);
    }
  }
}
