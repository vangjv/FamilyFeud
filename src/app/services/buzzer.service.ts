import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { BuzzerEvent } from '../models/buzzer-event';
import { KeyConflictResult } from '../models/key-conflict-result';
import {
  detectKeyConflict,
  normalizeBuzzerKey,
  validateBuzzerKey,
} from '../utils/key-conflict-detector';

/**
 * Keyboard buzzers for the face-off.
 *
 * The service owns one permanent pair of document-level keydown/keyup listeners
 * (installed when it is created) and is armed/disarmed by GameStateService.
 * A key press counts as a buzz only when ALL of these hold:
 *  - buzzers are armed and nobody has buzzed yet;
 *  - the event is not an auto-repeat (`event.repeat`), and the key was not already
 *    physically down (it must have been released since it was last pressed, so a
 *    held key can never win again after a reset);
 *  - no Ctrl/Alt/Meta modifier is held;
 *  - the event target is not an editable control (input, textarea, select,
 *    contenteditable), so the host can type while buzzers are armed.
 */
@Injectable({
  providedIn: 'root',
})
export class BuzzerService implements OnDestroy {
  private buzzerPressedSubject = new Subject<BuzzerEvent>();
  /** Emits once per accepted buzz. GameStateService is the (root) subscriber. */
  public buzzerPressed$: Observable<BuzzerEvent> = this.buzzerPressedSubject.asObservable();

  private isActiveSubject = new BehaviorSubject<boolean>(false);
  /** True while buzzers are armed and waiting for the first press. */
  public isActive$: Observable<boolean> = this.isActiveSubject.asObservable();

  private teamAKey = '';
  private teamBKey = '';

  /** Keys currently held down (normalised). Cleared on window blur. */
  private readonly downKeys = new Set<string>();

  private readonly onKeyDown = (event: KeyboardEvent) => this.handleKeyDown(event);
  private readonly onKeyUp = (event: KeyboardEvent) =>
    this.downKeys.delete(normalizeBuzzerKey(event.key));
  private readonly onBlur = () => this.downKeys.clear();

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', this.onKeyDown);
      document.addEventListener('keyup', this.onKeyUp);
      window.addEventListener('blur', this.onBlur);
    }
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', this.onKeyDown);
      document.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
    }
  }

  /** Current armed state (synchronous). */
  get isActive(): boolean {
    return this.isActiveSubject.value;
  }

  /**
   * Arms the buzzers with the given team keys.
   *
   * @returns false (and stays disarmed) when a key is invalid or the keys conflict
   */
  activateBuzzers(teamAKey: string, teamBKey: string): boolean {
    const conflict = this.checkKeyConflict(teamAKey, teamBKey);
    if (conflict.hasConflict) {
      console.warn(`[BuzzerService] Cannot arm buzzers: ${conflict.message}`);
      this.deactivateBuzzers();
      return false;
    }

    this.teamAKey = normalizeBuzzerKey(teamAKey);
    this.teamBKey = normalizeBuzzerKey(teamBKey);
    if (!this.isActiveSubject.value) {
      this.isActiveSubject.next(true);
    }
    return true;
  }

  /**
   * Replaces the armed keys without disarming (used when the host changes a buzzer
   * key while a face-off is open). Disarms if the new keys are unusable.
   */
  updateKeys(teamAKey: string, teamBKey: string): boolean {
    if (!this.isActiveSubject.value) {
      return false;
    }
    return this.activateBuzzers(teamAKey, teamBKey);
  }

  /** Disarms the buzzers. Safe to call when already disarmed. */
  deactivateBuzzers(): void {
    this.teamAKey = '';
    this.teamBKey = '';
    if (this.isActiveSubject.value) {
      this.isActiveSubject.next(false);
    }
  }

  /** True when the key may be used as a buzzer key (single printable, non-space character). */
  isKeyValid(key: string): boolean {
    return !validateBuzzerKey(key).hasConflict;
  }

  /** Checks both keys for validity and for being identical. */
  checkKeyConflict(keyA: string, keyB: string): KeyConflictResult {
    return detectKeyConflict(keyA, keyB);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    const pressedKey = normalizeBuzzerKey(event.key);
    if (!pressedKey) {
      return;
    }

    // Track physical key state first, whether or not buzzers are armed.
    const wasAlreadyDown = this.downKeys.has(pressedKey);
    this.downKeys.add(pressedKey);

    if (!this.isActiveSubject.value) {
      return;
    }

    if (event.repeat || wasAlreadyDown) {
      return;
    }

    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }

    if (this.isEditableTarget(event.target)) {
      return;
    }

    const teamId: 'A' | 'B' | null =
      pressedKey === this.teamAKey ? 'A' : pressedKey === this.teamBKey ? 'B' : null;
    if (!teamId) {
      return;
    }

    event.preventDefault();

    // Disarm before emitting so a second press in the same tick can never win.
    this.deactivateBuzzers();
    this.buzzerPressedSubject.next({
      teamId,
      timestamp: Date.now(),
      keyPressed: event.key,
    });
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
      return false;
    }
    const tag = target.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable
    );
  }
}
