import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameStateService } from '../../../services/game-state.service';
import { HostShortcutService, answersInBoardOrder } from '../../../services/host-shortcut.service';
import { Answer } from '../../../models/answer';
import { GamePhase } from '../../../models/game-phase';
import { AudioService } from '../../../services/audio.service';
import { HostConfirmService } from '../live/host-confirm.service';

interface AnswerDisplay {
  answer: Answer;
  revealed: boolean;
}

/**
 * The answer sheet of the live console: question, board visibility, round bank and
 * one row per answer with Reveal / Hide / "Steal with this" for the current phase.
 */
@Component({
  selector: 'app-answer-control-panel',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './answer-control-panel.component.html',
  styleUrl: './answer-control-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnswerControlPanelComponent {
  private readonly gameStateService = inject(GameStateService);
  private readonly audioService = inject(AudioService);
  private readonly confirm = inject(HostConfirmService);
  protected readonly shortcuts = inject(HostShortcutService);

  private readonly state = this.gameStateService.state;
  readonly currentRound = computed(() => this.state()?.currentRound ?? null);
  readonly roundPoints = computed(() => this.currentRound()?.roundPoints ?? 0);
  readonly multiplier = computed(() => this.currentRound()?.multiplier ?? 1);
  readonly bankTotal = computed(() => this.roundPoints() * this.multiplier());
  readonly questionVisible = computed(() => this.state()?.questionVisible ?? false);
  readonly gameOver = computed(() => this.state()?.phase === GamePhase.GAME_OVER);
  readonly allAnswersRevealed = this.gameStateService.allAnswersRevealed;

  /** Round is scored: reveals are for show only. */
  readonly roundOver = computed(() => this.state()?.phase === GamePhase.ROUND_ENDED);

  /** Scoring reveals in DECISION/PLAYING, non-scoring reveals in ROUND_ENDED. */
  readonly canReveal = computed(() => {
    const phase = this.state()?.phase;
    return (
      phase === GamePhase.DECISION ||
      phase === GamePhase.PLAYING ||
      phase === GamePhase.ROUND_ENDED
    );
  });

  readonly canSteal = computed(() => this.state()?.phase === GamePhase.STEAL);

  /** Why Reveal is unavailable, shown above the list; null when it is available. */
  readonly revealHint = computed(() => {
    switch (this.state()?.phase) {
      case GamePhase.QUESTION_LOADED:
      case GamePhase.FACE_OFF:
        return 'Answers unlock after the first buzz.';
      case GamePhase.STEAL:
        return 'Steal attempt — pick the stolen answer, or resolve it in the bar above.';
      default:
        return null;
    }
  });

  /** Answers in board order (highest points first) with their revealed state. */
  readonly answerDisplays = computed<AnswerDisplay[]>(() => {
    const round = this.currentRound();
    return answersInBoardOrder(round).map((answer) => ({
      answer,
      revealed:
        round?.answerStates.find((state) => state.answerId === answer.id)?.revealed ?? false,
    }));
  });

  toggleQuestionVisibility(): void {
    this.gameStateService.toggleQuestionVisibility();
  }

  revealAnswer(answerId: string): void {
    if (this.gameStateService.revealAnswer(answerId).ok) {
      this.audioService.play('reveal');
    }
  }

  hideAnswer(answerId: string): void {
    this.gameStateService.hideAnswer(answerId);
  }

  stealWithAnswer(answer: Answer): void {
    const state = this.state();
    const stealTeam = state?.currentRound?.stealTeam;
    const name = stealTeam === 'A' ? state?.teamA.name : state?.teamB.name;
    this.confirm.roundEnding(
      'steal-with-answer',
      `Steal with “${answer.text}” for ${name ?? 'the stealing team'}`,
      'Confirm steal',
      () => {
        if (this.gameStateService.resolveStealWithAnswer(answer.id).ok) {
          this.audioService.play('award');
        }
      }
    );
  }
}
