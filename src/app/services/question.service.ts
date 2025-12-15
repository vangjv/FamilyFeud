import { Injectable, signal, computed } from '@angular/core';
import { Question } from '../models/question';
import { QuestionValidationResult } from '../models/question-validation-result';
import { ValidationService } from './validation.service';

/**
 * Service that manages the question library and import functionality
 */
@Injectable({
  providedIn: 'root',
})
export class QuestionService {
  // All imported questions (using signals for zoneless change detection)
  private readonly allQuestionsSignal = signal<Question[]>([]);
  public readonly allQuestions = this.allQuestionsSignal.asReadonly();

  // Filtered questions (for search functionality)
  private readonly filteredQuestionsSignal = signal<Question[]>([]);
  public readonly filteredQuestions = this.filteredQuestionsSignal.asReadonly();

  // Question map for quick lookup by ID
  private questionMap = new Map<string, Question>();

  // GameStateService is set after initialization
  private gameStateService: any = null;

  constructor(private validationService: ValidationService) {}

  /**
   * Sets the game state service reference (circular dependency workaround)
   * @param gameStateService The GameStateService instance
   */
  setGameStateService(gameStateService: any): void {
    this.gameStateService = gameStateService;
  }

  /**
   * Imports questions from raw JSON data
   * @param json Raw JSON object where keys are question texts and values are answer arrays
   * @returns QuestionValidationResult with valid/invalid questions
   */
  importFromJSON(json: any): QuestionValidationResult {
    // Validate and parse questions
    const result = this.validationService.importQuestions(json);

    // Add valid questions to the library
    if (result.valid.length > 0) {
      const currentQuestions = this.allQuestionsSignal();
      const updatedQuestions = [...currentQuestions, ...result.valid];

      // Update question map
      for (const question of result.valid) {
        this.questionMap.set(question.id, question);
      }

      this.allQuestionsSignal.set(updatedQuestions);
      this.filteredQuestionsSignal.set(updatedQuestions);

      console.log(
        `[QuestionService] Imported ${result.valid.length} questions`
      );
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
   * Gets the total number of imported questions
   * @returns The total question count
   */
  getTotalQuestionCount(): number {
    return this.allQuestionsSignal().length;
  }

  /**
   * Clears all imported questions (useful for testing or resetting)
   */
  clearAllQuestions(): void {
    this.allQuestionsSignal.set([]);
    this.filteredQuestionsSignal.set([]);
    this.questionMap.clear();
    console.log('[QuestionService] All questions cleared');
  }

  /**
   * Searches questions by case-insensitive substring match on question text
   * @param query Search query string
   * @returns Array of matching questions
   */
  searchQuestions(query: string): Question[] {
    const allQuestions = this.allQuestionsSignal();

    if (!query || query.trim().length === 0) {
      return allQuestions;
    }

    const normalizedQuery = query.toLowerCase().trim();
    return allQuestions.filter(question =>
      question.questionText.toLowerCase().includes(normalizedQuery)
    );
  }

  /**
   * Sets a search filter and updates the filteredQuestions signal
   * @param query Search query string (empty string shows all questions)
   */
  setSearchFilter(query: string): void {
    const filteredQuestions = this.searchQuestions(query);
    this.filteredQuestionsSignal.set(filteredQuestions);
    console.log(`[QuestionService] Search filter applied: "${query}" (${filteredQuestions.length} results)`);
  }

  /**
   * Clears the search filter and shows all questions
   */
  clearSearchFilter(): void {
    this.filteredQuestionsSignal.set(this.allQuestionsSignal());
    console.log('[QuestionService] Search filter cleared');
  }
}
