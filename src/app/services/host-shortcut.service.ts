import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Answer } from '../models/answer';
import { GamePhase } from '../models/game-phase';
import { Round } from '../models/round';
import { AudioService } from './audio.service';
import { GameStateService } from './game-state.service';
import { HostSessionService } from './host-session.service';

/** Answers in board order (highest points first) — the order of shortcut keys 1–8. */
export function answersInBoardOrder(round: Round | null | undefined): Answer[] {
  return round ? [...round.question.answers].sort((a, b) => b.points - a.points) : [];
}

export type HostShortcutAction = 'reveal' | 'strike' | 'undo';

/**
 * Keyboard shortcuts for the live host console.
 *
 *   1–8            reveal that answer (board order) when a reveal is legal
 *   S or X         add a strike (face-off miss during the face-off)
 *   Z or Ctrl+Z    undo the last action
 *
 * A key press is IGNORED when any of these hold:
 *  - shortcuts are not enabled (the dashboard enables them only on the live tab)
 *    or this tab is not the active host;
 *  - `event.repeat` (held key);
 *  - a modifier is held (Shift/Alt/Meta always; Ctrl except for Ctrl+Z);
 *  - focus is in an input, textarea, select or contenteditable element;
 *  - a modal dialog is open;
 *  - the key is one of the two teams' buzzer keys (buzzers always win);
 *  - the action is not legal right now (no error is shown).
 * Space and Enter are never handled, so focused buttons keep working.
 */
@Injectable({ providedIn: 'root' })
export class HostShortcutService implements OnDestroy {
  private readonly gameState = inject(GameStateService);
  private readonly hostSession = inject(HostSessionService);
  private readonly audio = inject(AudioService);

  private readonly enabledSignal = signal(false);
  /** True while the live console is on screen. */
  readonly enabled = this.enabledSignal.asReadonly();

  /** Lower-cased buzzer keys of both teams; shortcuts never fire for these. */
  readonly buzzerKeys = computed(() => {
    const state = this.gameState.state();
    return [state?.teamA.buzzerKey, state?.teamB.buzzerKey]
      .filter((key): key is string => !!key)
      .map((key) => key.toLowerCase());
  });

  /** Strike keys that are usable right now (S and X minus buzzer keys), upper-case. */
  readonly strikeKeys = computed(() =>
    ['s', 'x'].filter((key) => !this.buzzerKeys().includes(key)).map((key) => key.toUpperCase())
  );

  /** False when Z is a buzzer key (then neither Z nor Ctrl+Z undoes). */
  readonly undoKeyAvailable = computed(() => !this.buzzerKeys().includes('z'));

  /** True when digit `n` (1–8) is not taken by a buzzer key. */
  digitAvailable(n: number): boolean {
    return !this.buzzerKeys().includes(String(n));
  }

  private readonly onKeyDown = (event: KeyboardEvent) => this.handle(event);

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', this.onKeyDown);
    }
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', this.onKeyDown);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabledSignal.set(enabled);
  }

  /**
   * Handles one keydown. Returns the action performed, or null when the key was
   * ignored. Exposed for tests; normally called by the document listener.
   */
  handle(event: KeyboardEvent): HostShortcutAction | null {
    if (!this.enabledSignal() || this.hostSession.hostRole() !== 'active') return null;
    if (event.defaultPrevented || event.repeat) return null;
    if (typeof event.key !== 'string' || event.key.length !== 1) return null;

    const key = event.key.toLowerCase();
    const ctrlZ = event.ctrlKey && key === 'z';
    if (event.altKey || event.metaKey || event.shiftKey || (event.ctrlKey && !ctrlZ)) return null;
    if (this.isEditableTarget(event.target) || this.modalOpen()) return null;
    if (this.buzzerKeys().includes(key)) return null;

    let action: HostShortcutAction | null = null;
    if (key >= '1' && key <= '8') {
      action = this.reveal(Number(key) - 1) ? 'reveal' : null;
    } else if (key === 's' || key === 'x') {
      action = this.strike() ? 'strike' : null;
    } else if (key === 'z') {
      action = this.undo() ? 'undo' : null;
    }

    if (action) {
      event.preventDefault();
    }
    return action;
  }

  private reveal(index: number): boolean {
    const state = this.gameState.state();
    const round = state?.currentRound;
    if (!state || !round) return false;
    if (
      state.phase !== GamePhase.DECISION &&
      state.phase !== GamePhase.PLAYING &&
      state.phase !== GamePhase.ROUND_ENDED
    ) {
      return false;
    }

    const answer = answersInBoardOrder(round)[index];
    if (!answer) return false;
    if (round.answerStates.find((item) => item.answerId === answer.id)?.revealed) return false;

    if (!this.gameState.revealAnswer(answer.id).ok) return false;
    this.audio.play('reveal');
    return true;
  }

  private strike(): boolean {
    const state = this.gameState.state();
    const round = state?.currentRound;
    if (!state || !round) return false;

    const faceOff = state.phase === GamePhase.FACE_OFF || state.phase === GamePhase.DECISION;
    const playing =
      state.phase === GamePhase.PLAYING &&
      round.strikeCount < 3 &&
      !this.gameState.allAnswersRevealed();
    if (!faceOff && !playing) return false;

    // During the face-off addStrike() records a face-off miss (not a real strike).
    if (!this.gameState.addStrike().ok) return false;
    this.audio.play('strike');
    return true;
  }

  private undo(): boolean {
    if (!this.gameState.canUndo()) return false;
    return this.gameState.undo().ok;
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private modalOpen(): boolean {
    return typeof document !== 'undefined' && !!document.querySelector('[aria-modal="true"]');
  }
}
