import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { Subject, takeUntil } from 'rxjs';
import { GameStateService } from '../../../services/game-state.service';
import { Round } from '../../../models/round';
import { Answer } from '../../../models/answer';
import { AnswerState } from '../../../models/answer-state';
import { GamePhase } from '../../../models/game-phase';
import { AudioService } from '../../../services/audio.service';

interface AnswerDisplay {
  answer: Answer;
  revealed: boolean;
}

@Component({
  selector: 'app-answer-control-panel',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatIconModule],
  template: `
    <mat-card class="answer-control-panel game-card card-green">
      <mat-card-header>
        <mat-card-title>Answer Control</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <div *ngIf="!currentRound" class="no-question">
          <p>No question loaded</p>
        </div>

        <div *ngIf="currentRound" class="answers-section">
          <!-- Round Points Display -->
          <div class="round-points-display">
            <h3>Round Points: <span class="points">{{ roundPoints }}</span></h3>
          </div>

          <!-- Answer List -->
          <div class="answer-list">
            <div
              *ngFor="let item of answerDisplays; let i = index"
              class="answer-item"
              [class.revealed]="item.revealed"
            >
              <div class="answer-info">
                <span class="answer-number">{{ i + 1 }}</span>
                <span class="answer-text">{{ item.answer.text }}</span>
                <span class="answer-points">{{ item.answer.points }} pts</span>
              </div>
              <button
                mat-raised-button
                [color]="item.revealed ? 'default' : 'primary'"
                [disabled]="item.revealed || !canReveal"
                (click)="revealAnswer(item.answer.id)"
              >
                <mat-icon>{{ item.revealed ? 'check' : 'visibility' }}</mat-icon>
                {{ item.revealed ? 'Revealed' : 'Reveal' }}
              </button>
            </div>
          </div>
        </div>
      </mat-card-content>
    </mat-card>
  `,
  styles: [
    `
      .answer-control-panel {
        margin: 0;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .no-question {
        text-align: center;
        padding: 40px;
        color: #666;
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .answers-section {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .round-points-display {
        background-color: #e3f2fd;
        padding: 16px;
        border-radius: 8px;
        text-align: center;
      }

      .round-points-display h3 {
        margin: 0;
        font-size: 24px;
        color: #1976d2;
      }

      .round-points-display .points {
        font-weight: bold;
        color: #0d47a1;
        font-size: 32px;
      }

      .answer-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .answer-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        border: 2px solid #ddd;
        border-radius: 8px;
        background-color: #fff;
        transition: all 0.3s ease;
      }

      .answer-item.revealed {
        background-color: #e8f5e9;
        border-color: #4caf50;
        opacity: 0.7;
      }

      .answer-info {
        display: flex;
        align-items: center;
        gap: 16px;
        flex: 1;
      }

      .answer-number {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        background-color: #1976d2;
        color: white;
        border-radius: 50%;
        font-weight: bold;
        font-size: 16px;
      }

      .answer-item.revealed .answer-number {
        background-color: #4caf50;
      }

      .answer-text {
        flex: 1;
        font-size: 18px;
        font-weight: 500;
      }

      .answer-points {
        font-size: 16px;
        font-weight: bold;
        color: #1976d2;
        min-width: 80px;
        text-align: right;
      }

      .answer-item.revealed .answer-points {
        color: #4caf50;
      }

      button {
        min-width: 120px;
      }

      button mat-icon {
        margin-right: 4px;
      }
    `,
  ],
})
export class AnswerControlPanelComponent implements OnInit, OnDestroy {
  currentRound: Round | null = null;
  answerDisplays: AnswerDisplay[] = [];
  roundPoints: number = 0;
  canReveal = false;

  private destroy$ = new Subject<void>();

  constructor(private gameStateService: GameStateService, private audioService: AudioService) {}

  ngOnInit(): void {
    // Subscribe to current round changes
    this.gameStateService.currentRound$
      .pipe(takeUntil(this.destroy$))
      .subscribe((round) => {
        this.currentRound = round;
        this.updateAnswerDisplays();
      });

    this.gameStateService.currentPhase$
      .pipe(takeUntil(this.destroy$))
      .subscribe((phase) => {
        this.canReveal =
          phase === GamePhase.DECISION || phase === GamePhase.PLAYING;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Updates the answer displays based on current round state
   */
  private updateAnswerDisplays(): void {
    if (!this.currentRound) {
      this.answerDisplays = [];
      this.roundPoints = 0;
      return;
    }

    // Sort answers by points (descending order)
    const sortedAnswers = [...this.currentRound.question.answers].sort(
      (a, b) => b.points - a.points
    );

    // Create display items with revealed state
    this.answerDisplays = sortedAnswers.map((answer) => {
      const answerState = this.currentRound!.answerStates.find(
        (state) => state.answerId === answer.id
      );
      return {
        answer,
        revealed: answerState?.revealed || false,
      };
    });

    this.roundPoints = this.currentRound.roundPoints;
  }

  /**
   * Reveals an answer
   */
  revealAnswer(answerId: string): void {
    try {
      this.gameStateService.revealAnswer(answerId);
      this.audioService.play('reveal');
    } catch (error) {
      console.error('Error revealing answer:', error);
      alert(error instanceof Error ? error.message : 'Failed to reveal answer');
    }
  }
}
