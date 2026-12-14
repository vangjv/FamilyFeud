import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { MatIconModule } from '@angular/material/icon';
import { QuestionService } from '../../../services/question.service';
import { GameStateService } from '../../../services/game-state.service';
import { GamePhase } from '../../../models/game-phase';
import { Question } from '../../../models/question';

/**
 * Preview dialog for one library question: every answer with its points, plus
 * "Add to queue" (primary) and "Load now" (secondary, with the reason when off).
 */
@Component({
  selector: 'app-question-preview',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './question-preview.component.html',
  styleUrl: './question-preview.component.scss',
})
export class QuestionPreviewComponent {
  private readonly questionService = inject(QuestionService);
  private readonly gameStateService = inject(GameStateService);
  private readonly dialogRef = inject(DialogRef);

  protected readonly question = inject<Question>(DIALOG_DATA);

  protected readonly usedIds = this.gameStateService.usedQuestionIds;
  protected readonly queuedIds = this.gameStateService.queuedQuestionIds;
  protected readonly loadedId = computed(
    () => this.gameStateService.state()?.currentRound?.question.id ?? null
  );
  protected readonly canLoad = this.gameStateService.canLoadQuestion;

  protected readonly category = computed(() => {
    this.questionService.categories();
    return this.questionService.getCategory(this.question);
  });
  protected readonly totalPoints = computed(() =>
    this.question.answers.reduce((sum, answer) => sum + answer.points, 0)
  );
  /** Answer count before a bundled question was cut to the board's eight slots. */
  protected readonly originalAnswerCount = computed(() =>
    this.questionService.getOriginalAnswerCount(this.question.id)
  );

  protected readonly canQueue = computed(() => {
    const state = this.gameStateService.state();
    const live =
      state?.currentRound?.question.id === this.question.id &&
      state.phase !== GamePhase.ROUND_ENDED;
    return !this.queuedIds().has(this.question.id) && !live;
  });

  /** Why "Load now" is unavailable, or null when the question can be loaded. */
  protected readonly loadBlockedReason = computed(() => {
    if (this.canLoad()) return null;
    const state = this.gameStateService.state();
    if (!state) return 'The game is not ready yet.';
    if (state.phase === GamePhase.GAME_OVER) return 'The game is over — start a new game in Setup.';
    if (state.currentRound && state.phase !== GamePhase.ROUND_ENDED) {
      return 'A round is in progress — finish or discard it first.';
    }
    return `All ${state.roundLimit} rounds have been played.`;
  });

  protected addToQueue(questionId: string): void {
    this.gameStateService.addToQueue(questionId);
  }

  protected loadQuestion(questionId: string): void {
    this.gameStateService.loadQuestion(questionId);
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
