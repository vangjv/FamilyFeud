import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { BuzzerEvent } from '../models/buzzer-event';
import { KeyConflictResult } from '../models/key-conflict-result';
import { isReservedKey, detectKeyConflict } from '../utils/key-conflict-detector';

/**
 * Service that manages buzzer functionality for face-off competitions.
 * Handles keyboard input, first-press detection, and buzzer activation/deactivation.
 */
@Injectable({
  providedIn: 'root',
})
export class BuzzerService {
  // Observable for buzzer press events
  private buzzerPressedSubject = new Subject<BuzzerEvent>();
  public buzzerPressed$: Observable<BuzzerEvent> = this.buzzerPressedSubject.asObservable();

  // Observable for buzzer active state
  private isActiveSubject = new BehaviorSubject<boolean>(false);
  public isActive$: Observable<boolean> = this.isActiveSubject.asObservable();

  // Internal state
  private teamAKey: string = '';
  private teamBKey: string = '';
  private isLocked: boolean = false;
  private keydownHandler: ((event: KeyboardEvent) => void) | null = null;

  constructor() {}

  /**
   * Activates the buzzers with the specified keys for both teams.
   * Attaches a document-level keydown listener to detect buzzer presses.
   * 
   * @param teamAKey The keyboard key for Team A
   * @param teamBKey The keyboard key for Team B
   */
  activateBuzzers(teamAKey: string, teamBKey: string): void {
    // Validate keys before activating
    if (!this.isKeyValid(teamAKey)) {
      console.warn(`Team A key "${teamAKey}" is not valid for buzzer`);
      return;
    }
    if (!this.isKeyValid(teamBKey)) {
      console.warn(`Team B key "${teamBKey}" is not valid for buzzer`);
      return;
    }

    // Check for conflicts
    const conflictResult = this.checkKeyConflict(teamAKey, teamBKey);
    if (conflictResult.hasConflict) {
      console.warn(`Cannot activate buzzers: ${conflictResult.message}`);
      return;
    }

    this.teamAKey = teamAKey.toLowerCase();
    this.teamBKey = teamBKey.toLowerCase();
    this.isLocked = false;

    // Create and attach keydown handler
    this.keydownHandler = this.createKeydownHandler();
    document.addEventListener('keydown', this.keydownHandler);

    this.isActiveSubject.next(true);
  }

  /**
   * Deactivates the buzzers by removing the keydown listener and resetting state.
   */
  deactivateBuzzers(): void {
    if (this.keydownHandler) {
      document.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }

    this.isLocked = false;
    this.teamAKey = '';
    this.teamBKey = '';
    this.isActiveSubject.next(false);
  }

  /**
   * Checks if a key is valid for use as a buzzer key.
   * Invalid keys include F1-F12 and modifier combos (Ctrl, Alt, Meta).
   * 
   * @param key The key to validate
   * @returns true if the key is valid, false otherwise
   */
  isKeyValid(key: string): boolean {
    if (!key || key.length === 0) {
      return false;
    }

    // Check if it's a reserved key (F1-F12)
    if (isReservedKey(key)) {
      return false;
    }

    // Reserved key names that shouldn't be used alone
    const reservedKeyNames = ['Control', 'Alt', 'Meta', 'Shift'];
    if (reservedKeyNames.includes(key)) {
      return false;
    }

    return true;
  }

  /**
   * Checks for conflicts between two buzzer keys.
   * 
   * @param keyA Team A's buzzer key
   * @param keyB Team B's buzzer key
   * @returns KeyConflictResult indicating if there are any conflicts
   */
  checkKeyConflict(keyA: string, keyB: string): KeyConflictResult {
    return detectKeyConflict(keyA, keyB);
  }

  /**
   * Creates the keydown event handler for buzzer detection.
   * Detects the first valid key press, emits a BuzzerEvent, and auto-locks.
   */
  private createKeydownHandler(): (event: KeyboardEvent) => void {
    return (event: KeyboardEvent) => {
      // Ignore if already locked
      if (this.isLocked) {
        return;
      }

      // Ignore if modifier keys are pressed
      if (event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }

      const pressedKey = event.key.toLowerCase();

      // Check if this is Team A's key
      if (pressedKey === this.teamAKey) {
        event.preventDefault();
        this.handleBuzzerPress('A', event.key);
        return;
      }

      // Check if this is Team B's key
      if (pressedKey === this.teamBKey) {
        event.preventDefault();
        this.handleBuzzerPress('B', event.key);
        return;
      }
    };
  }

  /**
   * Handles a buzzer press by emitting an event and locking the buzzers.
   * 
   * @param teamId The team that pressed the buzzer
   * @param keyPressed The key that was pressed
   */
  private handleBuzzerPress(teamId: 'A' | 'B', keyPressed: string): void {
    // Lock the buzzers immediately to prevent double presses
    this.isLocked = true;

    // Emit the buzzer event
    const buzzerEvent: BuzzerEvent = {
      teamId,
      timestamp: Date.now(),
      keyPressed,
    };

    this.buzzerPressedSubject.next(buzzerEvent);

    // Deactivate after press is recorded
    this.deactivateBuzzers();
  }
}
