import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Dialog } from '@angular/cdk/dialog';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { MatIconModule } from '@angular/material/icon';
import { QuestionService } from '../../../services/question.service';
import { GameStateService } from '../../../services/game-state.service';
import { GamePhase } from '../../../models/game-phase';
import { Question } from '../../../models/question';
import { QuestionValidationResult } from '../../../models/question-validation-result';
import { QuestionPreviewComponent } from './question-preview.component';

/** Maximum import problems listed inline before "and N more". */
const MAX_LISTED_PROBLEMS = 20;

/**
 * Question library: search (questions + answers), category filter, state badges,
 * queueing, preview and JSON import. The search query and category filter live in
 * QuestionService, so they survive this tab being destroyed and re-created.
 */
@Component({
  selector: 'app-question-library',
  imports: [DecimalPipe, ScrollingModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './question-library.component.html',
  styleUrl: './question-library.component.scss',
})
export class QuestionLibraryComponent {
  private readonly questionService = inject(QuestionService);
  private readonly gameStateService = inject(GameStateService);
  private readonly dialog = inject(Dialog);

  /** Fixed row height (px) for the virtual list; matches `.row` in the stylesheet. */
  protected readonly rowHeight = 72;
  protected readonly maxListedProblems = MAX_LISTED_PROBLEMS;

  protected readonly questions = this.questionService.filteredQuestions;
  protected readonly totalQuestions = computed(() => this.questionService.allQuestions().length);
  protected readonly searchQuery = this.questionService.searchQuery;
  protected readonly categories = this.questionService.categories;
  protected readonly categoryFilter = this.questionService.categoryFilter;
  protected readonly isFiltered = computed(
    () => this.searchQuery().trim().length > 0 || this.categoryFilter() !== null
  );

  protected readonly importResult = signal<QuestionValidationResult | null>(null);
  protected readonly importFileName = signal('');

  /** Questions already played in this game / currently in the queue / loaded now. */
  protected readonly usedIds = this.gameStateService.usedQuestionIds;
  protected readonly queuedIds = this.gameStateService.queuedQuestionIds;
  protected readonly loadedId = computed(
    () => this.gameStateService.state()?.currentRound?.question.id ?? null
  );
  /** The loaded question while its round is still live (it cannot be queued then). */
  private readonly liveId = computed(() => {
    const state = this.gameStateService.state();
    return state?.currentRound && state.phase !== GamePhase.ROUND_ENDED
      ? state.currentRound.question.id
      : null;
  });
  protected readonly canLoad = this.gameStateService.canLoadQuestion;

  /** Why "Load now" is unavailable, or null when a question can be loaded. */
  protected readonly loadBlockedReason = computed(() => {
    if (this.canLoad()) return null;
    const state = this.gameStateService.state();
    if (!state) return 'The game is not ready yet.';
    if (state.phase === GamePhase.GAME_OVER) {
      return 'The game is over. Start a new game in Setup to load a question.';
    }
    if (state.currentRound && state.phase !== GamePhase.ROUND_ENDED) {
      return 'A round is in progress. Finish or discard it before loading another question.';
    }
    return `All ${state.roundLimit} rounds have been played. Finish the game, or add rounds in Setup.`;
  });

  constructor() {
    void this.questionService.loadCategories();

    // An import summary is stale once its questions have left the library (reset).
    effect(() => {
      this.questionService.allQuestions();
      const result = untracked(this.importResult);
      if (
        result &&
        result.valid.length > 0 &&
        !result.valid.some((question) => this.questionService.getQuestionById(question.id))
      ) {
        this.importResult.set(null);
      }
    });
  }

  protected trackById(_: number, question: Question): string {
    return question.id;
  }

  protected categoryOf(question: Question): string | null {
    return this.questionService.getCategory(question);
  }

  protected topPoints(question: Question): number {
    return question.answers.reduce((top, answer) => Math.max(top, answer.points), 0);
  }

  protected canQueue(question: Question): boolean {
    return !this.queuedIds().has(question.id) && this.liveId() !== question.id;
  }

  protected onSearchChange(query: string): void {
    this.questionService.setSearchFilter(query);
  }

  protected clearSearch(input: HTMLInputElement): void {
    this.questionService.clearSearchFilter();
    input.focus();
  }

  protected onCategoryChange(category: string): void {
    this.questionService.setCategoryFilter(category || null);
  }

  protected clearFilters(): void {
    this.questionService.clearSearchFilter();
    this.questionService.setCategoryFilter(null);
  }

  /** Adds a question to the end of the queue. */
  protected addToQueue(questionId: string): void {
    // Rejections are reported by the service as a host notification.
    this.gameStateService.addToQueue(questionId);
  }

  /** Loads a question onto the board immediately (starts the next round). */
  protected loadQuestion(questionId: string): void {
    // Rejections are reported by the service as a host notification.
    this.gameStateService.loadQuestion(questionId);
  }

  /** Opens the preview dialog (overlay with a focus trap; Escape closes it). */
  protected previewQuestion(question: Question): void {
    this.dialog.open(QuestionPreviewComponent, {
      data: question,
      ariaLabelledBy: 'previewTitle',
      width: '620px',
      maxWidth: '92vw',
    });
  }

  protected dismissImportResult(): void {
    this.importResult.set(null);
  }

  /** Handles file selection for import; problems are shown inline. */
  protected async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.importFileName.set(file.name);
    try {
      // Parsed here so an unreadable file is an inline message, not a console error.
      this.importResult.set(this.questionService.importFromJSON(JSON.parse(await file.text())));
    } catch (error) {
      this.importResult.set({
        valid: [],
        invalid: [
          {
            questionText: '',
            reason: `This file is not valid JSON (${error instanceof Error ? error.message : 'unreadable file'}). Download the template to see the expected format.`,
            rawData: null,
          },
        ],
        entitiesDecoded: 0,
        totalProcessed: 0,
      });
    }

    // Reset the input so the same file can be imported again.
    input.value = '';
  }
}
