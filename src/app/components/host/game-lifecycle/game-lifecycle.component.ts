import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  GameStateService,
  MAX_MULTIPLIER,
  MAX_ROUNDS,
  MIN_ROUNDS,
} from '../../../services/game-state.service';
import { HostSessionService } from '../../../services/host-session.service';
import { GamePhase } from '../../../models/game-phase';

type ActionId = 'new-game' | 'new-game-fresh' | 'end-game-now' | 'reset-everything';

interface DangerAction {
  /** Also the data-testid of the arming button; the confirm button adds "-confirm". */
  id: ActionId;
  title: string;
  /** One line shown all the time. */
  explanation: string;
  armLabel: string;
  confirmLabel: string;
}

const ACTIONS: readonly DangerAction[] = [
  {
    id: 'new-game',
    title: 'New game, same teams',
    explanation: 'Scores and rounds go back to zero. Teams, keys, queue and questions are kept.',
    armLabel: 'New game (keep teams)…',
    confirmLabel: 'Yes, start a new game',
  },
  {
    id: 'new-game-fresh',
    title: 'New game, new teams',
    explanation: 'Scores, rounds, team names, buzzer keys and the queue are reset.',
    armLabel: 'New game with new teams…',
    confirmLabel: 'Yes, reset teams and start',
  },
  {
    id: 'end-game-now',
    title: 'End the game early',
    explanation: 'The game ends with the current leader as winner. An unscored round is abandoned.',
    armLabel: 'End game now…',
    confirmLabel: 'Yes, end the game',
  },
  {
    id: 'reset-everything',
    title: 'Reset everything',
    explanation: 'Deletes the saved game, sound settings and every imported question from this browser.',
    armLabel: 'Reset everything…',
    confirmLabel: 'Yes, delete saved data',
  },
];

/**
 * Setup: game settings (number of rounds) and the "Game" danger zone — New game,
 * End game now and Reset everything. Destructive actions use an inline two-step
 * confirm (first click arms, second click confirms) — never window.confirm.
 */
@Component({
  selector: 'app-game-lifecycle',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './game-lifecycle.component.html',
  styleUrl: './game-lifecycle.component.scss',
})
export class GameLifecycleComponent {
  private readonly gameState = inject(GameStateService);
  private readonly hostSession = inject(HostSessionService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly actions = ACTIONS;
  protected readonly minRounds = MIN_ROUNDS;
  protected readonly maxRoundsLimit = MAX_ROUNDS;
  protected readonly roundOptions = Array.from(
    { length: MAX_ROUNDS - MIN_ROUNDS + 1 },
    (_, index) => MIN_ROUNDS + index
  );

  /** Which destructive action is waiting for its second (confirming) click. */
  protected readonly pending = signal<ActionId | null>(null);

  protected readonly maxRounds = computed(() => this.gameState.state()?.maxRounds ?? 3);
  protected readonly roundsPlayed = computed(() => this.gameState.state()?.roundNumber ?? 0);

  /** Why the rounds setting cannot be changed right now (null when it can). */
  protected readonly roundsLockedReason = computed(() => {
    const state = this.gameState.state();
    if (!state) return 'The game is not ready yet.';
    if (state.phase === GamePhase.GAME_OVER) {
      return 'The game is over. Start a new game to change the number of rounds.';
    }
    if (state.tiebreak) return 'The number of rounds cannot change during a tiebreak.';
    return null;
  });

  /** Multiplier of each round at the current setting, e.g. 1, 2, 3, 3. */
  protected readonly roundPlan = computed(() =>
    Array.from({ length: this.maxRounds() }, (_, index) => ({
      round: index + 1,
      multiplier: Math.min(index + 1, MAX_MULTIPLIER),
    }))
  );

  protected readonly canEndGame = computed(() => {
    const state = this.gameState.state();
    return !!state && state.phase !== GamePhase.GAME_OVER && state.phase !== GamePhase.SETUP;
  });

  /** Why an action is unavailable (null when it can be used). */
  protected disabledReason(id: ActionId): string | null {
    if (id !== 'end-game-now' || this.canEndGame()) return null;
    return this.gameState.state()?.phase === GamePhase.GAME_OVER
      ? 'The game is already over.'
      : 'No game is in progress yet.';
  }

  protected setMaxRounds(select: HTMLSelectElement): void {
    if (!this.gameState.setMaxRounds(Number(select.value)).ok) {
      // Rejected (the service has told the host why): show the real value again.
      select.value = String(this.maxRounds());
    }
  }

  /** First step: asks for confirmation. Focus goes to Cancel, the safe choice. */
  protected arm(id: ActionId): void {
    this.pending.set(id);
    this.focusAfterRender('confirm-cancel');
  }

  protected cancel(): void {
    const id = this.pending();
    this.pending.set(null);
    if (id) this.focusAfterRender(id);
  }

  /** Second step: performs the action. */
  protected confirm(id: ActionId): void {
    switch (id) {
      case 'new-game':
        this.gameState.newGame({ keepTeams: true, keepQueue: true });
        break;
      case 'new-game-fresh':
        this.gameState.newGame({ keepTeams: false, keepQueue: false });
        break;
      case 'end-game-now':
        this.gameState.endGameNow();
        break;
      case 'reset-everything':
        this.hostSession.resetEverything();
        break;
    }
    this.pending.set(null);
    this.focusAfterRender(id);
  }

  private focusAfterRender(testId: string): void {
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>(`[data-testid="${testId}"]:not(:disabled)`)
          ?.focus(),
      { injector: this.injector }
    );
  }
}
