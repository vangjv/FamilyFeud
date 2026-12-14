import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  output,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GamePhase } from '../../../models/game-phase';
import { AudioService } from '../../../services/audio.service';
import { GameStateService } from '../../../services/game-state.service';
import { HostConfirmService } from './host-confirm.service';

type TeamId = 'A' | 'B';

const PHASE_LABELS: Record<GamePhase, string> = {
  [GamePhase.SETUP]: 'Ready to start',
  [GamePhase.QUESTION_LOADED]: 'Question loaded',
  [GamePhase.FACE_OFF]: 'Face-off',
  [GamePhase.DECISION]: 'Play or pass',
  [GamePhase.PLAYING]: 'Round in play',
  [GamePhase.STEAL]: 'Steal attempt',
  [GamePhase.ROUND_ENDED]: 'Round over',
  [GamePhase.BETWEEN_ROUNDS]: 'Between rounds',
  [GamePhase.GAME_OVER]: 'Game over',
};

/**
 * Phase-driven "next step" bar: the plain-language phase, one sentence saying what
 * to do next, and the primary action(s) for the phase. Also hosts the inline
 * two-step confirmation for risky actions (HostConfirmService).
 */
@Component({
  selector: 'app-next-step-bar',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './next-step-bar.component.html',
  styleUrl: './next-step-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'confirm.cancel()' },
})
export class NextStepBarComponent {
  private readonly game = inject(GameStateService);
  private readonly audio = inject(AudioService);
  protected readonly confirm = inject(HostConfirmService);

  /** Asks the dashboard to switch tab. */
  readonly openTab = output<'questions' | 'setup'>();

  protected readonly P = GamePhase;
  protected readonly state = this.game.state;
  protected readonly phase = computed(() => this.state()?.phase ?? GamePhase.SETUP);
  protected readonly phaseLabel = computed(() => PHASE_LABELS[this.phase()]);
  protected readonly round = computed(() => this.state()?.currentRound ?? null);
  /** Synced flag kept by GameStateService: false after an undo, reload or takeover. */
  protected readonly buzzersOpen = computed(() => this.round()?.buzzersOpen ?? false);
  protected readonly questionVisible = computed(() => this.state()?.questionVisible ?? false);
  protected readonly queueLength = computed(() => this.state()?.questionQueue.length ?? 0);
  protected readonly allRevealed = this.game.allAnswersRevealed;
  protected readonly isFinalRound = this.game.isFinalRound;
  protected readonly canFinishGame = this.game.canFinishGame;
  protected readonly canStartTiebreak = this.game.canStartTiebreak;
  protected readonly canLoad = computed(() => this.queueLength() > 0 && this.game.canLoadQuestion());

  /** A question may be loaded in this phase (queue permitting). */
  protected readonly loadPhase = computed(() => {
    const phase = this.phase();
    return (
      (phase === GamePhase.SETUP ||
        phase === GamePhase.BETWEEN_ROUNDS ||
        phase === GamePhase.ROUND_ENDED) &&
      !this.canFinishGame()
    );
  });

  protected readonly nextRoundNumber = computed(() => (this.state()?.roundNumber ?? 0) + 1);
  protected readonly faceOffWinner = computed(() => this.round()?.faceOff?.winner ?? null);
  protected readonly playingTeam = computed(() => this.round()?.playingTeam ?? null);
  protected readonly stealTeam = computed(() => this.round()?.stealTeam ?? null);
  protected readonly bank = computed(() => this.round()?.roundPoints ?? 0);
  protected readonly multiplier = computed(() => this.round()?.multiplier ?? 1);
  protected readonly bankTotal = computed(() => this.bank() * this.multiplier());
  protected readonly tied = computed(() => {
    const state = this.state();
    return !!state && state.teamA.totalScore === state.teamB.totalScore;
  });

  /** "Points to Team B: 56 (28 × 2) · stolen" — neutral wording for plural team names. */
  protected readonly roundResultText = computed(() => {
    const result = this.round()?.roundResult;
    if (!result) return '';
    const maths = result.multiplier > 1 ? ` (${result.basePoints} × ${result.multiplier})` : '';
    const how =
      result.viaSteal === 'stolen'
        ? ' · stolen'
        : result.viaSteal === 'defended'
          ? ' · steal missed'
          : '';
    return `Points to ${this.teamName(result.teamId)}: ${result.points}${maths}${how}`;
  });

  protected readonly gameResultText = computed(() => {
    const winner = this.state()?.gameWinner;
    if (winner === 'A' || winner === 'B') return `Winner: ${this.teamName(winner)}`;
    return winner === 'DRAW' ? 'The game is a draw' : 'Game over';
  });

  protected readonly finalScoreText = computed(() => {
    const state = this.state();
    if (!state) return '';
    return `Final score: ${state.teamA.name} ${state.teamA.totalScore} – ${state.teamB.totalScore} ${state.teamB.name}`;
  });

  private readonly confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmButton');

  constructor() {
    // Move focus to the confirmation so keyboard users are not left behind.
    effect(() => {
      const button = this.confirmButton();
      if (button && this.confirm.pending()) {
        button.nativeElement.focus();
      }
    });
  }

  teamName(teamId: TeamId | null): string {
    const state = this.state();
    if (!teamId) return '';
    if (!state) return teamId === 'A' ? 'Team A' : 'Team B';
    return teamId === 'A' ? state.teamA.name : state.teamB.name;
  }

  protected buzzerKey(teamId: TeamId): string {
    const state = this.state();
    return ((teamId === 'A' ? state?.teamA.buzzerKey : state?.teamB.buzzerKey) ?? '').toUpperCase();
  }

  loadNext(): void {
    this.game.loadNextFromQueue();
  }

  showQuestion(): void {
    this.game.showQuestion();
  }

  openBuzzers(): void {
    this.game.startFaceOff();
  }

  decide(decision: 'PLAY' | 'PASS'): void {
    this.game.recordDecision(decision);
  }

  /** Award the bank to the playing team; asks first at 0 points or on a risky final round. */
  award(): void {
    const teamId = this.playingTeam();
    if (!teamId) return;
    const run = () => {
      if (this.game.awardPoints(teamId).ok) this.audio.play('award');
    };
    const name = this.teamName(teamId);
    if (this.bank() === 0) {
      this.confirm.request(
        'award-points',
        `The bank is empty. End the round and award 0 points to ${name}?`,
        'Award 0 points',
        run
      );
      return;
    }
    this.confirm.roundEnding(
      'award-points',
      `Award ${this.bankTotal()} points to ${name} and end the round`,
      `Award ${this.bankTotal()}`,
      run
    );
  }

  stealMissed(): void {
    this.confirm.roundEnding(
      'steal-missed',
      `Steal missed — ${this.teamName(this.playingTeam())} keeps ${this.bankTotal()} points`,
      'Steal missed',
      () => {
        if (this.game.resolveSteal(false).ok) this.audio.play('miss');
      }
    );
  }

  revealAll(): void {
    this.game.revealAllAnswers();
  }

  clearRound(): void {
    this.game.clearRound();
  }

  finishGame(): void {
    this.game.finishGame();
  }

  startTiebreak(): void {
    this.game.startTiebreak();
  }
}
