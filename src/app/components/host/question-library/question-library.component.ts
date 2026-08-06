import { Component, computed, signal, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { QuestionService } from '../../../services/question.service';
import { GameStateService } from '../../../services/game-state.service';
import { Question } from '../../../models/question';
import { QuestionValidationResult } from '../../../models/question-validation-result';
import { Answer } from '../../../models/answer';

/**
 * Component for managing the question library and importing questions
 */
@Component({
  selector: 'app-question-library',
  imports: [CommonModule, FormsModule, MatCardModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-card class="question-library game-card">
      <mat-card-header>
        <mat-card-title>Question Library</mat-card-title>
      </mat-card-header>
      <mat-card-content>

      <p class="library-intro">
        Built-in questions are ready to play. Importing your own file is optional and adds
        its questions to this library.
      </p>

      <!-- Question File Actions -->
      <div class="upload-section">
        <div class="question-file-actions">
          <label for="fileInput" class="upload-label">
            <span class="upload-button">📁 Import your questions.json</span>
          </label>
          <a
            class="template-button"
            href="sample-questions.json"
            download="questions.json"
          >
            ⬇ Download questions.json template
          </a>
        </div>
        <input
          id="fileInput"
          type="file"
          accept=".json"
          (change)="onFileSelected($event)"
          style="display: none;"
        />
      </div>

      <!-- Import Status -->
      <div class="import-status" *ngIf="importResult()">
        <div class="status-summary" [class.has-errors]="importResult()!.invalid.length > 0">
          <p>
            ✓ Imported: {{ importResult()!.valid.length }} questions
            <span *ngIf="importResult()!.invalid.length > 0">
              | ⚠️ Skipped: {{ importResult()!.invalid.length }} invalid questions
            </span>
          </p>
          <p *ngIf="importResult()!.entitiesDecoded > 0">
            Decoded {{ importResult()!.entitiesDecoded }} HTML entities
          </p>
        </div>

        <!-- Validation Warnings -->
        <div class="validation-warnings" *ngIf="importResult()!.invalid.length > 0">
          <h4>Import Warnings:</h4>
          <div class="warning-list">
            <div
              class="warning-item"
              *ngFor="let error of importResult()!.invalid.slice(0, 10)"
            >
              <strong>{{ error.questionText || '(Malformed question)' }}</strong>
              <p>{{ error.reason }}</p>
            </div>
            <p *ngIf="importResult()!.invalid.length > 10" class="more-warnings">
              ... and {{ importResult()!.invalid.length - 10 }} more warnings
            </p>
          </div>
        </div>
      </div>

      <!-- Question Count -->
      <div class="question-count">
        <p>
          <strong>Total Questions:</strong> {{ totalQuestions() }}
          <span *ngIf="searchQuery()"> | Showing: {{ questions().length }}</span>
        </p>
      </div>

      <!-- Search Section -->
      <div class="search-section" *ngIf="totalQuestions() > 0">
        <input
          type="text"
          class="search-input"
          placeholder="Search questions..."
          [ngModel]="searchQuery()"
          (ngModelChange)="onSearchChange($event)"
        />
        <button
          class="clear-search-button"
          *ngIf="searchQuery()"
          (click)="clearSearch()"
        >
          ✕ Clear
        </button>
      </div>

      <!-- Question List -->
      <div class="question-list" *ngIf="questions().length > 0">
        <h3>Available Questions</h3>
        <div class="question-items">
          <div class="question-item" *ngFor="let question of questions()">
            <div class="question-content">
              <div class="question-text">{{ question.questionText }}</div>
              <div class="question-meta">
                {{ question.answers.length }} answers
              </div>
            </div>
            <div class="question-actions">
              <button class="preview-button" (click)="previewQuestion(question)">
                👁️ Preview
              </button>
              <button class="queue-button" (click)="addToQueue(question.id)">
                ➕ Queue
              </button>
              <button class="load-button" (click)="loadQuestion(question.id)">
                ▶️ Load
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="no-questions" *ngIf="questions().length === 0 && totalQuestions() === 0">
        <p>No questions are available. Import a questions.json file to continue.</p>
      </div>

      <div class="no-results" *ngIf="questions().length === 0 && totalQuestions() > 0">
        <p>No questions match your search. Try a different query.</p>
      </div>

      <!-- Preview Modal -->
      <div class="preview-modal" *ngIf="previewedQuestion()" (click)="closePreview()">
        <div class="preview-content" (click)="$event.stopPropagation()">
          <div class="preview-header">
            <h3>Question Preview</h3>
            <button class="close-button" (click)="closePreview()">✕</button>
          </div>
          <div class="preview-body">
            <div class="preview-question">
              <strong>Question:</strong>
              <p>{{ previewedQuestion()!.questionText }}</p>
            </div>
            <div class="preview-answers">
              <strong>Answers ({{ previewedQuestion()!.answers.length }}):</strong>
              <div class="answer-list">
                <div class="answer-item" *ngFor="let answer of previewedQuestion()!.answers; let i = index">
                  <span class="answer-rank">{{ i + 1 }}.</span>
                  <span class="answer-text">{{ answer.text }}</span>
                  <span class="answer-points">{{ answer.points }} pts</span>
                </div>
              </div>
            </div>
          </div>
          <div class="preview-footer">
            <button class="preview-action-button queue-button" (click)="addToQueue(previewedQuestion()!.id); closePreview()">
              ➕ Add to Queue
            </button>
            <button class="preview-action-button load-button" (click)="loadQuestion(previewedQuestion()!.id); closePreview()">
              ▶️ Load Question
            </button>
          </div>
        </div>
      </div>
      </mat-card-content>
    </mat-card>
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

      .library-intro {
        margin: 16px 0 0;
        color: #42526e;
        line-height: 1.5;
      }

      .question-file-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
      }

      .upload-label {
        cursor: pointer;
      }

      .upload-button,
      .template-button {
        display: inline-block;
        padding: 12px 24px;
        color: white;
        border-radius: 4px;
        font-weight: bold;
        text-decoration: none;
        transition: background-color 0.3s, transform 0.15s;
      }

      .upload-button {
        background-color: #4caf50;
      }

      .upload-button:hover {
        background-color: #45a049;
      }

      .template-button {
        background-color: #1565c0;
      }

      .template-button:hover {
        background-color: #0d47a1;
      }

      .upload-button:active,
      .template-button:active {
        transform: scale(0.98);
      }

      .upload-label:focus-within .upload-button,
      .template-button:focus-visible {
        outline: 3px solid #ffbf47;
        outline-offset: 3px;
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

      .no-questions,
      .no-results {
        text-align: center;
        padding: 40px;
        color: #777;
      }

      .no-questions p,
      .no-results p {
        margin: 0;
        font-size: 16px;
      }

      .search-section {
        margin: 20px 0;
        display: flex;
        gap: 10px;
        align-items: center;
      }

      .search-input {
        flex: 1;
        padding: 12px;
        border: 2px solid #ddd;
        border-radius: 4px;
        font-size: 16px;
        transition: border-color 0.3s;
      }

      .search-input:focus {
        outline: none;
        border-color: #2196f3;
      }

      .clear-search-button {
        padding: 12px 20px;
        background-color: #f44336;
        color: white;
        border: none;
        border-radius: 4px;
        font-weight: bold;
        cursor: pointer;
        transition: background-color 0.3s;
        white-space: nowrap;
      }

      .clear-search-button:hover {
        background-color: #d32f2f;
      }

      .question-actions {
        display: flex;
        gap: 8px;
        align-items: center;
      }

      .preview-button,
      .queue-button {
        padding: 8px 16px;
        color: white;
        border: none;
        border-radius: 4px;
        font-weight: bold;
        cursor: pointer;
        transition: background-color 0.3s;
        white-space: nowrap;
      }

      .preview-button {
        background-color: #ff9800;
      }

      .preview-button:hover {
        background-color: #f57c00;
      }

      .queue-button {
        background-color: #9c27b0;
      }

      .queue-button:hover {
        background-color: #7b1fa2;
      }

      .preview-modal {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: rgba(0, 0, 0, 0.6);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 1000;
        animation: fadeIn 0.2s ease-in;
      }

      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      .preview-content {
        background-color: white;
        border-radius: 8px;
        max-width: 700px;
        max-height: 80vh;
        width: 90%;
        display: flex;
        flex-direction: column;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
        animation: slideUp 0.3s ease-out;
      }

      @keyframes slideUp {
        from {
          transform: translateY(30px);
          opacity: 0;
        }
        to {
          transform: translateY(0);
          opacity: 1;
        }
      }

      .preview-header {
        padding: 20px;
        border-bottom: 1px solid #ddd;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .preview-header h3 {
        margin: 0;
        color: #333;
      }

      .close-button {
        background-color: transparent;
        border: none;
        font-size: 24px;
        color: #777;
        cursor: pointer;
        padding: 0;
        width: 32px;
        height: 32px;
        border-radius: 4px;
        transition: background-color 0.3s;
      }

      .close-button:hover {
        background-color: #f0f0f0;
        color: #333;
      }

      .preview-body {
        padding: 20px;
        overflow-y: auto;
        flex: 1;
      }

      .preview-question {
        margin-bottom: 20px;
      }

      .preview-question strong {
        display: block;
        margin-bottom: 10px;
        color: #333;
        font-size: 16px;
      }

      .preview-question p {
        margin: 0;
        font-size: 18px;
        color: #555;
        line-height: 1.5;
      }

      .preview-answers strong {
        display: block;
        margin-bottom: 10px;
        color: #333;
        font-size: 16px;
      }

      .answer-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .answer-item {
        display: flex;
        align-items: center;
        padding: 12px;
        background-color: #f5f5f5;
        border-radius: 4px;
        gap: 12px;
      }

      .answer-rank {
        font-weight: bold;
        color: #666;
        min-width: 30px;
      }

      .answer-text {
        flex: 1;
        color: #333;
        font-size: 16px;
      }

      .answer-points {
        font-weight: bold;
        color: #2196f3;
        padding: 4px 12px;
        background-color: #e3f2fd;
        border-radius: 12px;
        white-space: nowrap;
      }

      .preview-footer {
        padding: 20px;
        border-top: 1px solid #ddd;
        display: flex;
        gap: 12px;
        justify-content: flex-end;
      }

      .preview-action-button {
        padding: 10px 20px;
        border: none;
        border-radius: 4px;
        font-weight: bold;
        cursor: pointer;
        transition: background-color 0.3s;
      }
    `,
  ],
})
export class QuestionLibraryComponent {
  // Service dependencies
  private questionService = inject(QuestionService);
  private gameStateService = inject(GameStateService);

  // Use signals for reactive state - works seamlessly with zoneless change detection
  protected readonly questions = this.questionService.filteredQuestions;
  protected readonly totalQuestions = computed(() => this.questionService.allQuestions().length);
  protected readonly importResult = signal<QuestionValidationResult | null>(null);
  protected readonly searchQuery = signal('');
  protected readonly previewedQuestion = signal<Question | null>(null);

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

  /**
   * Handles search query changes
   */
  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.questionService.setSearchFilter(query);
  }

  /**
   * Clears the search filter
   */
  clearSearch(): void {
    this.searchQuery.set('');
    this.questionService.clearSearchFilter();
  }

  /**
   * Adds a question to the queue
   */
  addToQueue(questionId: string): void {
    try {
      this.gameStateService.addToQueue(questionId);
      console.log('[QuestionLibrary] Question added to queue:', questionId);
    } catch (error) {
      console.error('[QuestionLibrary] Failed to add question to queue:', error);
      alert(error instanceof Error ? error.message : 'Failed to add question to queue');
    }
  }

  /**
   * Opens the preview modal for a question
   */
  previewQuestion(question: Question): void {
    this.previewedQuestion.set(question);
  }

  /**
   * Closes the preview modal
   */
  closePreview(): void {
    this.previewedQuestion.set(null);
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
      const result = await this.questionService.importFromFile(file);
      this.importResult.set(result);
      console.log('[QuestionLibrary] Import result:', result);
    } catch (error) {
      console.error('[QuestionLibrary] Failed to import', error);
      this.importResult.set({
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
      });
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
