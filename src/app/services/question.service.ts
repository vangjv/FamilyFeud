import { Injectable, signal } from '@angular/core';
import { Question } from '../models/question';
import { QuestionValidationResult } from '../models/question-validation-result';
import { ValidationService } from './validation.service';
import { PersistenceService } from './persistence.service';
import bundledQuestionsJson from '../../../questions-array.json';

interface BundledQuestionEntry {
  question: string;
  answers: [string, number][];
}

const MAX_BOARD_ANSWERS = 8;

/** A library category with the number of questions currently in it. */
export interface QuestionCategory {
  name: string;
  count: number;
}

/** Category given to every host-imported question. */
export const IMPORTED_CATEGORY = 'Imported';

/** Shipped category data: question text → category name. */
const CATEGORY_MAP_URL = 'questions/question_to_category.json';

const categoryKey = (text: string): string => text.trim().toLowerCase();

/**
 * Service that manages the question library and import functionality.
 * Imported questions are persisted to localStorage and restored on start.
 */
@Injectable({
  providedIn: 'root',
})
export class QuestionService {
  // Plain instance (no dependencies) so the service stays constructible with `new`.
  private readonly persistence = new PersistenceService();

  // All available questions (using signals for zoneless change detection)
  private readonly allQuestionsSignal = signal<Question[]>([]);
  public readonly allQuestions = this.allQuestionsSignal.asReadonly();

  // Filtered questions (for search functionality)
  private readonly filteredQuestionsSignal = signal<Question[]>([]);
  public readonly filteredQuestions = this.filteredQuestionsSignal.asReadonly();

  // Question map for quick lookup by ID
  private questionMap = new Map<string, Question>();

  private bundledQuestions: Question[] = [];
  private importedQuestions: Question[] = [];
  private currentFilter = '';

  // Search query and category filter live here (not in the library component) so
  // they survive the Questions tab being destroyed and re-created.
  private readonly searchQuerySignal = signal('');
  /** The active search query (questions + answers). */
  public readonly searchQuery = this.searchQuerySignal.asReadonly();

  private readonly categoryFilterSignal = signal<string | null>(null);
  /** The active category filter, or null for every category. */
  public readonly categoryFilter = this.categoryFilterSignal.asReadonly();

  private readonly categoriesSignal = signal<QuestionCategory[]>([]);
  /** Categories with question counts, largest first. Empty until category data loads. */
  public readonly categories = this.categoriesSignal.asReadonly();

  private categoryByText = new Map<string, string>();
  private categoryLoad: Promise<void> | null = null;

  // Bundled questions that shipped with more answers than the board can show.
  private originalAnswerCounts = new Map<string, number>();

  constructor(private validationService: ValidationService) {
    this.loadBundledQuestions();
    this.restoreImportedQuestions();
  }

  /**
   * Imports questions from raw JSON data
   * @param json Raw JSON object where keys are question texts and values are answer arrays
   * @returns QuestionValidationResult with valid/invalid questions
   */
  importFromJSON(json: unknown): QuestionValidationResult {
    const result = this.validationService.importQuestions(json);

    if (result.valid.length > 0) {
      this.mergeImported(result.valid);
      if (!this.persistence.saveImportedQuestions(this.importedQuestions)) {
        result.invalid.push({
          questionText: '',
          reason:
            'Imported questions could not be saved in this browser; they will be lost when the host page reloads.',
          rawData: null,
        });
      }
    }

    return result;
  }

  /**
   * Imports questions from a File object
   * @param file The file to import
   * @returns Promise resolving to QuestionValidationResult
   */
  async importFromFile(file: File): Promise<QuestionValidationResult> {
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      return this.importFromJSON(json);
    } catch (error) {
      console.error('[QuestionService] Failed to import file', error);
      return {
        valid: [],
        invalid: [
          {
            questionText: '',
            reason: `Failed to parse file: ${error instanceof Error ? error.message : 'Unknown error'}`,
            rawData: null,
          },
        ],
        entitiesDecoded: 0,
        totalProcessed: 0,
      };
    }
  }

  /**
   * Gets a question by its ID
   * @param id The question ID
   * @returns The question or undefined if not found
   */
  getQuestionById(id: string): Question | undefined {
    return this.questionMap.get(id);
  }

  /**
   * Gets the total number of questions in the library
   */
  getTotalQuestionCount(): number {
    return this.allQuestionsSignal().length;
  }

  /** Number of host-imported questions currently in the library. */
  getImportedQuestionCount(): number {
    return this.importedQuestions.length;
  }

  /**
   * Removes every imported question (library returns to the bundled pack) and
   * clears them from localStorage.
   */
  clearImportedQuestions(): void {
    this.importedQuestions = [];
    this.persistence.saveImportedQuestions([]);
    this.rebuild();
  }

  /**
   * Clears all questions, bundled included (useful for testing)
   */
  clearAllQuestions(): void {
    this.bundledQuestions = [];
    this.importedQuestions = [];
    this.rebuild();
  }

  /**
   * Case-insensitive substring search over question text AND answer text.
   * @param query Search query string
   * @returns Array of matching questions
   */
  searchQuestions(query: string): Question[] {
    const allQuestions = this.allQuestionsSignal();

    if (!query || query.trim().length === 0) {
      return allQuestions;
    }

    const normalizedQuery = query.toLowerCase().trim();
    return allQuestions.filter(
      (question) =>
        question.questionText.toLowerCase().includes(normalizedQuery) ||
        question.answers.some((answer) => answer.text.toLowerCase().includes(normalizedQuery))
    );
  }

  /**
   * Sets a search filter and updates the filteredQuestions signal
   * @param query Search query string (empty string shows all questions)
   */
  setSearchFilter(query: string): void {
    this.currentFilter = query;
    this.searchQuerySignal.set(query);
    this.filteredQuestionsSignal.set(this.applyFilters());
  }

  /**
   * Clears the search filter and shows all questions
   */
  clearSearchFilter(): void {
    this.setSearchFilter('');
  }

  /**
   * Loads the shipped category data (once). Safe to call repeatedly; on failure
   * the library simply has no category filter and a later call tries again.
   */
  loadCategories(): Promise<void> {
    this.categoryLoad ??= fetch(CATEGORY_MAP_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((map: Record<string, string>) => this.applyCategoryMap(map))
      .catch((error) => {
        console.warn('[QuestionService] Category data is unavailable', error);
        this.categoryLoad = null;
      });
    return this.categoryLoad;
  }

  /** Installs category data (question text → category name). */
  applyCategoryMap(map: Record<string, string>): void {
    const byText = new Map<string, string>();
    for (const [text, category] of Object.entries(map ?? {})) {
      if (typeof category === 'string' && category.trim().length > 0) {
        byText.set(categoryKey(text), category);
      }
    }
    this.categoryByText = byText;
    this.rebuildCategories();
    this.filteredQuestionsSignal.set(this.applyFilters());
  }

  /** Category of a question: "Imported" for host imports, null when unknown. */
  getCategory(question: Question): string | null {
    if (question.source === 'imported') return IMPORTED_CATEGORY;
    return this.categoryByText.get(categoryKey(question.questionText)) ?? null;
  }

  /** Restricts filteredQuestions to one category (null shows every category). */
  setCategoryFilter(category: string | null): void {
    this.categoryFilterSignal.set(category || null);
    this.filteredQuestionsSignal.set(this.applyFilters());
  }

  /**
   * Number of answers a bundled question shipped with when that was more than the
   * board's eight slots (the library keeps the top eight); null otherwise.
   */
  getOriginalAnswerCount(questionId: string): number | null {
    return this.originalAnswerCounts.get(questionId) ?? null;
  }

  private applyFilters(): Question[] {
    const matches = this.searchQuestions(this.currentFilter);
    const category = this.categoryFilterSignal();
    return category
      ? matches.filter((question) => this.getCategory(question) === category)
      : matches;
  }

  private rebuildCategories(): void {
    const counts = new Map<string, number>();
    for (const question of this.allQuestionsSignal()) {
      const category = this.getCategory(question);
      if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    const categories = [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    this.categoriesSignal.set(categories);

    // A filter on a category that no longer exists would hide the whole library.
    const active = this.categoryFilterSignal();
    if (active && !counts.has(active)) {
      this.categoryFilterSignal.set(null);
    }
  }

  /** Imported questions go first and replace bundled questions with the same id. */
  private mergeImported(questions: Question[]): void {
    const incomingIds = new Set(questions.map((question) => question.id));
    this.importedQuestions = [
      ...questions,
      ...this.importedQuestions.filter((question) => !incomingIds.has(question.id)),
    ];
    this.rebuild();
  }

  private rebuild(): void {
    const importedIds = new Set(this.importedQuestions.map((question) => question.id));
    const all = [
      ...this.importedQuestions,
      ...this.bundledQuestions.filter((question) => !importedIds.has(question.id)),
    ];

    this.questionMap = new Map(all.map((question) => [question.id, question]));
    this.allQuestionsSignal.set(all);
    this.rebuildCategories();
    this.filteredQuestionsSignal.set(this.applyFilters());
  }

  private restoreImportedQuestions(): void {
    const saved = this.persistence.loadImportedQuestions();
    if (saved.length > 0) {
      this.mergeImported(saved.map((question) => ({ ...question, source: 'imported' as const })));
    }
  }

  /**
   * Loads the repository question pack into the application bundle. The board
   * supports up to eight slots, so bundled entries are capped without relaxing
   * validation for user-provided files.
   */
  private loadBundledQuestions(): void {
    const entries = bundledQuestionsJson as BundledQuestionEntry[];
    const bundledData = Object.fromEntries(
      entries.map(({ question, answers }) => [
        question,
        answers.slice(0, MAX_BOARD_ANSWERS),
      ])
    );
    const result = this.validationService.importQuestions(bundledData);
    this.bundledQuestions = result.valid.map((question) => ({
      ...question,
      source: 'bundled' as const,
    }));

    const cutByText = new Map<string, number>();
    for (const { question, answers } of entries) {
      if (answers.length > MAX_BOARD_ANSWERS) cutByText.set(categoryKey(question), answers.length);
    }
    this.originalAnswerCounts = new Map();
    for (const question of this.bundledQuestions) {
      const original = cutByText.get(categoryKey(question.questionText));
      if (original) this.originalAnswerCounts.set(question.id, original);
    }
    this.rebuild();

    if (result.invalid.length > 0) {
      console.warn(
        `[QuestionService] Skipped ${result.invalid.length} invalid bundled questions`
      );
    }
  }
}
