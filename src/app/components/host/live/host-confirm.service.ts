import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { GameStateService } from '../../../services/game-state.service';

export interface PendingConfirm {
  /** Stable id of the action being confirmed, e.g. 'award-points' */
  id: string;
  /** Question shown to the host */
  message: string;
  /** Label of the confirming button */
  confirmLabel: string;
  run: () => void;
  /** Time the confirmation was requested (ms) */
  at: number;
}

/**
 * Inline two-step confirmation for risky host actions (no window.confirm, no dialog).
 *
 * A component calls `request()`; the next-step bar renders the question with
 * Confirm / Cancel buttons. The request is dropped automatically as soon as the game
 * state changes (undo, a buzz, another action), so a stale confirmation can never
 * be accepted later.
 */
@Injectable({ providedIn: 'root' })
export class HostConfirmService {
  private readonly gameState = inject(GameStateService);

  /** Clicks on Confirm within this many ms of the request are ignored (double-click guard). */
  static readonly GUARD_MS = 350;

  private readonly pendingSignal = signal<PendingConfirm | null>(null);
  readonly pending = this.pendingSignal.asReadonly();

  /** Hidden answers left in the current round. */
  readonly hiddenAnswers = computed(
    () =>
      this.gameState.state()?.currentRound?.answerStates.filter((answer) => !answer.revealed)
        .length ?? 0
  );

  /** True when ending the round now deserves a second look: final round, answers still hidden. */
  readonly finalRoundWithHiddenAnswers = computed(
    () => this.gameState.isFinalRound() && this.hiddenAnswers() > 0
  );

  constructor() {
    effect(() => {
      this.gameState.state();
      untracked(() => this.pendingSignal.set(null));
    });
  }

  request(id: string, message: string, confirmLabel: string, run: () => void): void {
    this.pendingSignal.set({ id, message, confirmLabel, run, at: Date.now() });
  }

  /**
   * Runs `run` immediately, or asks first when this is the final round and answers
   * are still hidden. `what` completes the sentence "… {what}?".
   */
  roundEnding(id: string, what: string, confirmLabel: string, run: () => void): void {
    if (!this.finalRoundWithHiddenAnswers()) {
      run();
      return;
    }
    const hidden = this.hiddenAnswers();
    this.request(
      id,
      `Final round, and ${hidden} ${hidden === 1 ? 'answer is' : 'answers are'} still hidden. ${what}?`,
      confirmLabel,
      run
    );
  }

  confirm(): void {
    const pending = this.pendingSignal();
    if (!pending || Date.now() - pending.at < HostConfirmService.GUARD_MS) return;
    this.pendingSignal.set(null);
    pending.run();
  }

  cancel(): void {
    this.pendingSignal.set(null);
  }
}
