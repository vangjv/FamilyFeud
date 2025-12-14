import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { QuestionService } from '../../../services/question.service';
import { GameStateService } from '../../../services/game-state.service';
import { Question } from '../../../models/question';
import { QuestionValidationResult } from '../../../models/question-validation-result';

/**
 * Component for managing the question library and importing questions
 */
@Component({
  selector: 'app-question-library',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="question-library">
      <h2>Question Library</h2>

      <!-- File Upload Section -->
      <div class="upload-section">
        <label for="fileInput" class="upload-label">
          <span class="upload-button">📁 Import Questions from JSON</span>
        </label>
        <input
          id="fileInput"
          type="file"
          accept=".json"
          (change)="onFileSelected($event)"
          style="display: none;"
        />
      </div>

      <!-- Import Status -->
      <div class="import-status" *ngIf="importResult">
        <div class="status-summary" [class.has-errors]="importResult.invalid.length > 0">
          <p>
            ✓ Imported: {{ importResult.valid.length }} questions
            <span *ngIf="importResult.invalid.length > 0">
              | ⚠️ Skipped: {{ importResult.invalid.length }} invalid questions
            </span>
          </p>
          <p *ngIf="importResult.entitiesDecoded > 0">
            Decoded {{ importResult.entitiesDecoded }} HTML entities
          </p>
        </div>

        <!-- Validation Warnings -->
        <div class="validation-warnings" *ngIf="importResult.invalid.length > 0">
          <h4>Import Warnings:</h4>
          <div class="warning-list">
            <div
              class="warning-item"
              *ngFor="let error of importResult.invalid.slice(0, 10)"
            >
              <strong>{{ error.questionText || '(Malformed question)' }}</strong>
              <p>{{ error.reason }}</p>
            </div>
            <p *ngIf="importResult.invalid.length > 10" class="more-warnings">
              ... and {{ importResult.invalid.length - 10 }} more warnings
            </p>
          </div>
        </div>
      </div>

      <!-- Question Count -->
      <div class="question-count">
        <p>
          <strong>Total Questions:</strong> {{ totalQuestions }}
        </p>
      </div>

      <!-- Question List -->
      <div class="question-list" *ngIf="questions.length > 0">
        <h3>Available Questions</h3>
        <div class="question-items">
          <div class="question-item" *ngFor="let question of questions">
            <div class="question-content">
              <div class="question-text">{{ question.questionText }}</div>
              <div class="question-meta">
                {{ question.answers.length }} answers
              </div>
            </div>
            <button class="load-button" (click)="loadQuestion(question.id)">
              Load
            </button>
          </div>
        </div>
      </div>

      <div class="no-questions" *ngIf="questions.length === 0">
        <p>No questions loaded. Import a JSON file to get started.</p>
      </div>
    </div>
  `,
  styles: [
    `
      .question-library {
        padding: 20px;
        background-color: #f5f5f5;
        border-radius: 8px;
        margin-bottom: 20px;
      }

      h2 {
        margin-top: 0;
        color: #333;
      }

      .upload-section {
        margin: 20px 0;
      }

      .upload-label {
        cursor: pointer;
      }

      .upload-button {
        display: inline-block;
        padding: 12px 24px;
        background-color: #4caf50;
        color: white;
        border-radius: 4px;
        font-weight: bold;
        transition: background-color 0.3s;
      }

      .upload-button:hover {
        background-color: #45a049;
      }

      .import-status {
        margin: 20px 0;
        padding: 15px;
        background-color: white;
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
      }

      .status-summary {
        padding: 10px;
        background-color: #d4edda;
        border: 1px solid #c3e6cb;
        border-radius: 4px;
        color: #155724;
      }

      .status-summary.has-errors {
        background-color: #fff3cd;
        border-color: #ffc107;
        color: #856404;
      }

      .status-summary p {
        margin: 5px 0;
      }

      .validation-warnings {
        margin-top: 15px;
      }

      .validation-warnings h4 {
        margin: 0 0 10px 0;
        color: #856404;
      }

      .warning-list {
        max-height: 300px;
        overflow-y: auto;
      }

      .warning-item {
        padding: 10px;
        margin-bottom: 10px;
        background-color: #fff3cd;
        border-left: 4px solid #ffc107;
        border-radius: 4px;
      }

      .warning-item strong {
        display: block;
        margin-bottom: 5px;
        color: #856404;
      }

      .warning-item p {
        margin: 0;
        font-size: 14px;
        color: #856404;
      }

      .more-warnings {
        text-align: center;
        color: #856404;
        font-style: italic;
      }

      .question-count {
        margin: 15px 0;
        padding: 10px;
        background-color: white;
        border-radius: 4px;
      }

      .question-count p {
        margin: 0;
        font-size: 16px;
      }

      .question-list {
        margin-top: 20px;
      }

      .question-list h3 {
        margin-bottom: 15px;
        color: #333;
      }

      .question-items {
        max-height: 400px;
        overflow-y: auto;
      }

      .question-item {
        padding: 12px;
        margin-bottom: 10px;
        background-color: white;
        border-radius: 4px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 15px;
      }

      .question-content {
        flex: 1;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .question-text {
        flex: 1;
        font-weight: 500;
        color: #333;
      }

      .question-meta {
        color: #777;
        font-size: 14px;
        margin-left: 15px;
      }

      .load-button {
        padding: 8px 16px;
        background-color: #2196f3;
        color: white;
        border: none;
        border-radius: 4px;
        font-weight: bold;
        cursor: pointer;
        transition: background-color 0.3s;
        white-space: nowrap;
      }

      .load-button:hover {
        background-color: #1976d2;
      }

      .load-button:active {
        transform: scale(0.98);
      }

      .no-questions {
        text-align: center;
        padding: 40px;
        color: #777;
      }

      .no-questions p {
        margin: 0;
        font-size: 16px;
      }
    `,
  ],
})
export class QuestionLibraryComponent implements OnInit, OnDestroy {
  questions: Question[] = [];
  totalQuestions = 0;
  importResult: QuestionValidationResult | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private questionService: QuestionService,
    private gameStateService: GameStateService
  ) {}

  /**
   * Loads a question into the game
   */
  loadQuestion(questionId: string): void {
    try {
      this.gameStateService.loadQuestion(questionId);
      console.log('[QuestionLibrary] Question loaded:', questionId);
    } catch (error) {
      console.error('[QuestionLibrary] Failed to load question:', error);
      alert(error instanceof Error ? error.message : 'Failed to load question');
    }
  }

  ngOnInit(): void {
    // Subscribe to questions
    this.questionService.allQuestions$
      .pipe(takeUntil(this.destroy$))
      .subscribe((questions) => {
        this.questions = questions;
        this.totalQuestions = questions.length;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Handles file selection for import
   */
  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) {
      return;
    }

    const file = input.files[0];
    console.log('[QuestionLibrary] Importing file:', file.name);

    try {
      this.importResult = await this.questionService.importFromFile(file);
      console.log('[QuestionLibrary] Import result:', this.importResult);
    } catch (error) {
      console.error('[QuestionLibrary] Failed to import', error);
      this.importResult = {
        valid: [],
        invalid: [
          {
            questionText: '',
            reason: `Failed to import: ${error instanceof Error ? error.message : 'Unknown error'}`,
            rawData: null,
          },
        ],
        entitiesDecoded: 0,
        totalProcessed: 0,
      };
    }

    // Reset the input so the same file can be imported again
    try {
      input.value = '';
    } catch (error) {
      // Ignore errors when resetting input value
      console.warn('[QuestionLibrary] Could not reset input value', error);
    }
  }
}
