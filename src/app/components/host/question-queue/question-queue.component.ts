import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { Subject, takeUntil, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import { GameStateService } from '../../../services/game-state.service';
import { QuestionService } from '../../../services/question.service';
import { GamePhase } from '../../../models/game-phase';

interface QueuedQuestion {
  id: string;
  questionText: string;
  answerCount: number;
  isCurrentlyLoaded: boolean;
}

/**
 * Component for managing the question queue
 */
@Component({
  selector: 'app-question-queue',
  standalone: true,
  imports: [CommonModule, MatCardModule],
  template: `
    <mat-card class="question-queue game-card">
      <mat-card-header>
        <mat-card-title>Question Queue</mat-card-title>
      </mat-card-header>
      <mat-card-content>
      <div class="queue-header">
        <button
          class="next-question-button"
          [disabled]="!canLoadNextQuestion"
          (click)="loadNextQuestion()"
        >
          ▶️ Next Question
        </button>
      </div>

      <div class="queue-count">
        <p>
          <strong>{{ queuedQuestions.length }}</strong>
          {{ queuedQuestions.length === 1 ? 'question' : 'questions' }} in queue
        </p>
      </div>

      <div class="queue-list" *ngIf="queuedQuestions.length > 0">
        <div
          class="queue-item"
          *ngFor="let question of queuedQuestions; let i = index"
          [class.currently-loaded]="question.isCurrentlyLoaded"
        >
          <div class="queue-position">{{ i + 1 }}</div>
          <div class="queue-question-content">
            <div class="queue-question-text">
              {{ question.questionText }}
              <span class="current-indicator" *ngIf="question.isCurrentlyLoaded">
                ● Currently Loaded
              </span>
            </div>
            <div class="queue-question-meta">
              {{ question.answerCount }} answers
            </div>
          </div>
          <button
            class="remove-button"
            (click)="removeFromQueue(question.id)"
            [disabled]="question.isCurrentlyLoaded"
            [title]="question.isCurrentlyLoaded ? 'Cannot remove currently loaded question' : 'Remove from queue'"
          >
            ✕
          </button>
        </div>
      </div>

      <div class="empty-queue" *ngIf="queuedQuestions.length === 0">
        <p>Queue is empty</p>
        <p class="empty-queue-hint">Add questions from the library to build your game queue</p>
      </div>
      </mat-card-content>
    </mat-card>
  `,
  styles: [`
    .question-queue {
      padding: 20px;
      background-color: #f5f5f5;
      border-radius: 8px;
      margin-bottom: 20px;
    }

    .queue-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 15px;
    }

    .queue-header h3 {
      margin: 0;
      color: #333;
    }

    .next-question-button {
      padding: 10px 20px;
      background-color: #4caf50;
      color: white;
      border: none;
      border-radius: 4px;
      font-weight: bold;
      cursor: pointer;
      transition: background-color 0.3s;
    }

    .next-question-button:hover:not(:disabled) {
      background-color: #45a049;
    }

    .next-question-button:disabled {
      background-color: #ccc;
      cursor: not-allowed;
    }

    .queue-count {
      margin-bottom: 15px;
      padding: 10px;
      background-color: white;
      border-radius: 4px;
    }

    .queue-count p {
      margin: 0;
      font-size: 16px;
      color: #555;
    }

    .queue-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: 400px;
      overflow-y: auto;
    }

    .queue-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      background-color: white;
      border-radius: 4px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      transition: all 0.3s;
    }

    .queue-item.currently-loaded {
      background-color: #e3f2fd;
      border: 2px solid #2196f3;
    }

    .queue-position {
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 36px;
      height: 36px;
      background-color: #9c27b0;
      color: white;
      font-weight: bold;
      border-radius: 50%;
      font-size: 16px;
    }

    .queue-item.currently-loaded .queue-position {
      background-color: #2196f3;
    }

    .queue-question-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .queue-question-text {
      font-weight: 500;
      color: #333;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .current-indicator {
      color: #2196f3;
      font-size: 14px;
      font-weight: bold;
    }

    .queue-question-meta {
      color: #777;
      font-size: 14px;
    }

    .remove-button {
      padding: 8px 12px;
      background-color: #f44336;
      color: white;
      border: none;
      border-radius: 4px;
      font-weight: bold;
      cursor: pointer;
      transition: background-color 0.3s;
      font-size: 18px;
      line-height: 1;
    }

    .remove-button:hover:not(:disabled) {
      background-color: #d32f2f;
    }

    .remove-button:disabled {
      background-color: #ccc;
      cursor: not-allowed;
      opacity: 0.5;
    }

    .empty-queue {
      text-align: center;
      padding: 40px 20px;
      color: #777;
    }

    .empty-queue p {
      margin: 0 0 10px 0;
      font-size: 16px;
    }

    .empty-queue-hint {
      font-size: 14px;
      color: #999;
    }
  `],
})
export class QuestionQueueComponent implements OnInit, OnDestroy {
  queuedQuestions: QueuedQuestion[] = [];
  canLoadNextQuestion = false;
  private destroy$ = new Subject<void>();

  constructor(
    private gameStateService: GameStateService,
    private questionService: QuestionService
  ) {}

  ngOnInit(): void {
    // Combine queue and current round to determine which question is loaded
    combineLatest([
      this.gameStateService.questionQueue$,
      this.gameStateService.currentRound$,
      this.gameStateService.currentPhase$
    ])
      .pipe(
        takeUntil(this.destroy$),
        map(([queueIds, currentRound, phase]) => {
          const currentQuestionId = currentRound?.question?.id || null;

          return {
            questions: queueIds.map(id => {
              const question = this.questionService.getQuestionById(id);
              return {
                id,
                questionText: question?.questionText || 'Unknown Question',
                answerCount: question?.answers.length || 0,
                isCurrentlyLoaded: id === currentQuestionId
              };
            }),
            canLoadNextQuestion:
              queueIds.length > 0 &&
              currentRound === null &&
              phase !== GamePhase.GAME_OVER
          };
        })
      )
      .subscribe(({ questions, canLoadNextQuestion }) => {
        this.queuedQuestions = questions;
        this.canLoadNextQuestion = canLoadNextQuestion;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Loads the next question from the queue
   */
  loadNextQuestion(): void {
    if (!this.canLoadNextQuestion) return;

    try {
      const success = this.gameStateService.loadNextFromQueue();
      if (!success) {
        console.warn('[QuestionQueue] Queue is empty');
        alert('Queue is empty. Add questions to the queue first.');
      } else {
        console.log('[QuestionQueue] Loaded next question from queue');
      }
    } catch (error) {
      console.error('[QuestionQueue] Failed to load next question:', error);
      alert(error instanceof Error ? error.message : 'Failed to load next question');
    }
  }

  /**
   * Removes a question from the queue
   */
  removeFromQueue(questionId: string): void {
    try {
      this.gameStateService.removeFromQueue(questionId);
      console.log('[QuestionQueue] Removed question from queue:', questionId);
    } catch (error) {
      console.error('[QuestionQueue] Failed to remove question:', error);
      alert(error instanceof Error ? error.message : 'Failed to remove question');
    }
  }
}
