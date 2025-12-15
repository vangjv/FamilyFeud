import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { trigger, state, style, transition, animate } from '@angular/animations';
import { Round } from '../../../models/round';
import { Answer } from '../../../models/answer';

interface AnswerSlot {
  answer: Answer;
  revealed: boolean;
  slotNumber: number;
}

@Component({
  selector: 'app-answer-board',
  standalone: true,
  imports: [CommonModule],
  animations: [
    trigger('revealAnimation', [
      state('hidden', style({
        transform: 'rotateY(0deg)',
        backgroundColor: '#1976d2',
      })),
      state('revealed', style({
        transform: 'rotateY(360deg)',
        backgroundColor: '#4caf50',
      })),
      transition('hidden => revealed', [
        animate('500ms ease-in-out')
      ]),
    ]),
  ],
  template: `
    <div class="answer-board">
      <div class="answer-grid" [class.grid-layout-{{ answerSlots.length }}]>
        <div
          *ngFor="let slot of answerSlots"
          class="answer-slot"
          [@revealAnimation]="slot.revealed ? 'revealed' : 'hidden'"
        >
          <div class="slot-content" *ngIf="!slot.revealed">
            <div class="slot-number">{{ slot.slotNumber }}</div>
          </div>
          <div class="slot-content revealed-content" *ngIf="slot.revealed">
            <div class="answer-text">{{ slot.answer.text }}</div>
            <div class="answer-points">{{ slot.answer.points }}</div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .answer-board {
        width: 100%;
        max-width: 1400px;
        margin: 0 auto;
        padding: 0 10px;
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: center;
        overflow: hidden;
      }

      .answer-grid {
        display: grid;
        gap: 10px;
        width: 100%;
        height: 100%;
        align-content: center;
      }

      /* Layout for different answer counts */
      .grid-layout-1,
      .grid-layout-2 {
        grid-template-columns: 1fr;
      }

      .grid-layout-3,
      .grid-layout-4 {
        grid-template-columns: repeat(2, 1fr);
      }

      .grid-layout-5,
      .grid-layout-6,
      .grid-layout-7,
      .grid-layout-8 {
        grid-template-columns: repeat(2, 1fr);
      }

      .answer-slot {
        background-color: #1976d2;
        border: 4px solid #0d47a1;
        border-radius: 12px;
        height: 100%;
        min-height: 60px;
        display: flex;
        align-items: center;
        justify-content: center;
        perspective: 1000px;
        transition: all 0.3s ease;
      }

      .slot-content {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }

      .slot-number {
        font-size: 48px;
        font-weight: bold;
        color: white;
        text-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
      }

      .revealed-content {
        background-color: #4caf50;
      }

      .answer-text {
        font-size: 28px;
        font-weight: bold;
        color: white;
        text-align: center;
        margin-bottom: 12px;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
      }

      .answer-points {
        font-size: 36px;
        font-weight: bold;
        color: #ffd700;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
      }

      /* Responsive adjustments for 1080p */
      @media (min-width: 1920px) {
        .answer-slot {
          min-height: 140px;
        }

        .slot-number {
          font-size: 56px;
        }

        .answer-text {
          font-size: 32px;
        }

        .answer-points {
          font-size: 42px;
        }
      }

      /* Responsive adjustments for 4K */
      @media (min-width: 3840px) {
        .answer-grid {
          gap: 24px;
        }

        .answer-slot {
          min-height: 200px;
          border-width: 6px;
        }

        .slot-number {
          font-size: 72px;
        }

        .answer-text {
          font-size: 48px;
        }

        .answer-points {
          font-size: 56px;
        }
      }

      /* Tablet and smaller screens */
      @media (max-width: 1024px) {
        .answer-grid {
          gap: 12px;
        }

        .answer-slot {
          min-height: 100px;
        }

        .slot-number {
          font-size: 36px;
        }

        .answer-text {
          font-size: 20px;
        }

        .answer-points {
          font-size: 28px;
        }
      }

      /* Mobile screens */
      @media (max-width: 768px) {
        .grid-layout-3,
        .grid-layout-4,
        .grid-layout-5,
        .grid-layout-6,
        .grid-layout-7,
        .grid-layout-8 {
          grid-template-columns: 1fr;
        }

        .answer-slot {
          min-height: 80px;
        }

        .slot-number {
          font-size: 28px;
        }

        .answer-text {
          font-size: 18px;
        }

        .answer-points {
          font-size: 24px;
        }
      }
    `,
  ],
})
export class AnswerBoardComponent implements OnChanges {
  @Input() currentRound: Round | null = null;

  answerSlots: AnswerSlot[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['currentRound']) {
      this.updateAnswerSlots();
    }
  }

  /**
   * Updates the answer slots based on current round
   */
  private updateAnswerSlots(): void {
    if (!this.currentRound) {
      this.answerSlots = [];
      return;
    }

    // Sort answers by points (descending order)
    const sortedAnswers = [...this.currentRound.question.answers].sort(
      (a, b) => b.points - a.points
    );

    // Create slots with revealed state
    this.answerSlots = sortedAnswers.map((answer, index) => {
      const answerState = this.currentRound!.answerStates.find(
        (state) => state.answerId === answer.id
      );
      return {
        answer,
        revealed: answerState?.revealed || false,
        slotNumber: index + 1,
      };
    });
  }
}
