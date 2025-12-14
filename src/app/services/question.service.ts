import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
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
  // All imported questions
  private allQuestionsSubject = new BehaviorSubject<Question[]>([]);
  public allQuestions$: Observable<Question[]> =
    this.allQuestionsSubject.asObservable();

  // Filtered questions (for search functionality)
  private filteredQuestionsSubject = new BehaviorSubject<Question[]>([]);
  public filteredQuestions$: Observable<Question[]> =
    this.filteredQuestionsSubject.asObservable();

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
      const currentQuestions = this.allQuestionsSubject.value;
      const updatedQuestions = [...currentQuestions, ...result.valid];

      // Update question map
      for (const question of result.valid) {
        this.questionMap.set(question.id, question);
      }

      this.allQuestionsSubject.next(updatedQuestions);
      this.filteredQuestionsSubject.next(updatedQuestions);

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
    return this.allQuestionsSubject.value.length;
  }

  /**
   * Clears all imported questions (useful for testing or resetting)
   */
  clearAllQuestions(): void {
    this.allQuestionsSubject.next([]);
    this.filteredQuestionsSubject.next([]);
    this.questionMap.clear();
    console.log('[QuestionService] All questions cleared');
  }

  /**
   * Searches questions by case-insensitive substring match on question text
   * @param query Search query string
   * @returns Array of matching questions
   */
  searchQuestions(query: string): Question[] {
    const allQuestions = this.allQuestionsSubject.value;
    
    if (!query || query.trim().length === 0) {
      return allQuestions;
    }

    const normalizedQuery = query.toLowerCase().trim();
    return allQuestions.filter(question =>
      question.questionText.toLowerCase().includes(normalizedQuery)
    );
  }

  /**
   * Sets a search filter and updates the filteredQuestions$ observable
   * @param query Search query string (empty string shows all questions)
   */
  setSearchFilter(query: string): void {
    const filteredQuestions = this.searchQuestions(query);
    this.filteredQuestionsSubject.next(filteredQuestions);
    console.log(`[QuestionService] Search filter applied: "${query}" (${filteredQuestions.length} results)`);
  }

  /**
   * Clears the search filter and shows all questions
   */
  clearSearchFilter(): void {
    const allQuestions = this.allQuestionsSubject.value;
    this.filteredQuestionsSubject.next(allQuestions);
    console.log('[QuestionService] Search filter cleared');
  }
}
