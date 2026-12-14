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
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';
import { GameStateService, MAX_MULTIPLIER } from '../../../services/game-state.service';
import { QuestionService } from '../../../services/question.service';
import { GamePhase } from '../../../models/game-phase';

interface QueuedQuestion {
  id: string;
  questionText: string;
  answerCount: number;
  /** Round this question will be played in, or null when no round is left for it. */
  round: number | null;
  multiplier: number;
  isTiebreak: boolean;
  isCurrentlyLoaded: boolean;
}

/**
 * The question queue: play order with each question's round number and
 * multiplier, reordering (buttons or drag), removal, and the question that is on
 * the board right now.
 */
@Component({
  selector: 'app-question-queue',
  imports: [DragDropModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './question-queue.component.html',
  styleUrl: './question-queue.component.scss',
})
export class QuestionQueueComponent {
  private readonly gameStateService = inject(GameStateService);
  private readonly questionService = inject(QuestionService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  private readonly state = this.gameStateService.state;

  /** Screen-reader announcement after a move or removal. */
  protected readonly announcement = signal('');

  protected readonly gameOver = computed(() => this.state()?.phase === GamePhase.GAME_OVER);

  /** The round currently on the board (kept while its result is showing). */
  protected readonly onBoard = computed(() => {
    const state = this.state();
    const round = state?.currentRound;
    if (!state || !round) return null;
    return {
      questionText: round.question.questionText,
      roundNumber: state.roundNumber,
      multiplier: round.multiplier,
      isTiebreak: round.isTiebreak,
      ended: state.phase === GamePhase.ROUND_ENDED || state.phase === GamePhase.GAME_OVER,
    };
  });

  /**
   * Round numbering for the queue. After GAME_OVER the queue is carried into the
   * next game, so it is numbered from round 1 again.
   */
  private readonly plan = computed(() => {
    const state = this.state();
    if (!state) return { firstRound: 1, lastRound: 0, tiebreak: false };
    if (state.phase === GamePhase.GAME_OVER) {
      return { firstRound: 1, lastRound: state.maxRounds, tiebreak: false };
    }
    return {
      firstRound: state.roundNumber + 1,
      lastRound: state.roundLimit,
      tiebreak: state.tiebreak,
    };
  });

  protected readonly roundsLeft = computed(() =>
    Math.max(0, this.plan().lastRound - this.plan().firstRound + 1)
  );

  protected readonly queuedQuestions = computed<QueuedQuestion[]>(() => {
    const state = this.state();
    const { firstRound, lastRound, tiebreak } = this.plan();
    const loadedId = state?.currentRound?.question.id ?? null;
    // Re-resolve texts when the library changes (import / reset).
    this.questionService.allQuestions();

    return (state?.questionQueue ?? []).map((id, index) => {
      const question = this.questionService.getQuestionById(id);
      const round = firstRound + index;
      return {
        id,
        questionText: question?.questionText ?? 'Question no longer in the library',
        answerCount: question?.answers.length ?? 0,
        round: round <= lastRound ? round : null,
        multiplier: tiebreak ? 1 : Math.min(round, MAX_MULTIPLIER),
        isTiebreak: tiebreak,
        isCurrentlyLoaded: id === loadedId,
      };
    });
  });

  /** Queued questions that have no round left to be played in. */
  protected readonly spareCount = computed(
    () => this.queuedQuestions().filter((question) => question.round === null).length
  );

  /** Rounds still without a queued question. */
  protected readonly shortBy = computed(() =>
    Math.max(0, this.roundsLeft() - this.queuedQuestions().length)
  );

  protected readonly canLoadNextQuestion = computed(
    () => this.queuedQuestions().length > 0 && this.gameStateService.canLoadQuestion()
  );

  /** Loads the next question from the queue. */
  protected loadNextQuestion(): void {
    if (!this.canLoadNextQuestion()) return;
    // Rejections are reported by the service as a host notification.
    this.gameStateService.loadNextFromQueue();
  }

  protected removeFromQueue(question: QueuedQuestion, index: number): void {
    if (!this.gameStateService.removeFromQueue(question.id).ok) return;
    this.announcement.set(`Removed from the queue: ${question.questionText}`);
    // Keep keyboard focus in the list: the row that took this position, else the last row.
    this.focusAfterRender(() => {
      const rows = this.host.nativeElement.querySelectorAll<HTMLElement>('[data-testid="queue-item"]');
      const row = rows[Math.min(index, rows.length - 1)];
      return row?.querySelector<HTMLElement>('[data-testid="queue-remove"]') ?? null;
    });
  }

  /** Moves a question one position up (-1) or down (+1); focus follows the question. */
  protected move(question: QueuedQuestion, index: number, delta: -1 | 1): void {
    const target = index + delta;
    const total = this.queuedQuestions().length;
    if (target < 0 || target >= total) return;
    if (!this.gameStateService.moveInQueue(question.id, target).ok) return;

    this.announcement.set(`Moved to position ${target + 1} of ${total}: ${question.questionText}`);
    this.focusAfterRender(() => {
      const row = this.host.nativeElement.querySelectorAll<HTMLElement>(
        '[data-testid="queue-item"]'
      )[target];
      const same = delta < 0 ? 'queue-move-up' : 'queue-move-down';
      const other = delta < 0 ? 'queue-move-down' : 'queue-move-up';
      const button = row?.querySelector<HTMLButtonElement>(`[data-testid="${same}"]`);
      return button && !button.disabled
        ? button
        : (row?.querySelector<HTMLElement>(`[data-testid="${other}"]`) ?? null);
    });
  }

  protected drop(event: CdkDragDrop<unknown>): void {
    const question = this.queuedQuestions()[event.previousIndex];
    if (!question || event.previousIndex === event.currentIndex) return;
    if (this.gameStateService.moveInQueue(question.id, event.currentIndex).ok) {
      this.announcement.set(
        `Moved to position ${event.currentIndex + 1} of ${this.queuedQuestions().length}: ${question.questionText}`
      );
    }
  }

  private focusAfterRender(find: () => HTMLElement | null): void {
    afterNextRender(() => find()?.focus(), { injector: this.injector });
  }
}
