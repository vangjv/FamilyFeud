import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { trigger, state, style, transition, animate } from '@angular/animations';
import { Round } from '../../../models/round';
import { Answer } from '../../../models/answer';

interface AnswerSlot {
  answer: Answer | null;
  revealed: boolean;
  slotNumber: number | null;
}

@Component({
  selector: 'app-answer-board',
  standalone: true,
  imports: [CommonModule],
  animations: [
    trigger('revealAnimation', [
      state('hidden', style({
        transform: 'rotateX(0deg)',
      })),
      state('revealed', style({
        transform: 'rotateX(180deg)',
      })),
      transition('hidden => revealed', [
        animate('600ms cubic-bezier(0.4, 0.0, 0.2, 1)')
      ]),
    ]),
  ],
  template: `
    <div class="answer-board">
      <div class="answer-grid">
        <div
          *ngFor="let slot of answerSlots"
          class="answer-slot-container"
        >
          <div class="flipper" [@revealAnimation]="slot.revealed ? 'revealed' : 'hidden'">
            <!-- Front (Hidden/Number) -->
            <div class="front" [class.empty]="!slot.slotNumber">
              <div class="slot-number" *ngIf="slot.slotNumber">{{ slot.slotNumber }}</div>
            </div>
            
            <!-- Back (Revealed Answer) -->
            <div class="back">
              <ng-container *ngIf="slot.answer">
                <div class="answer-text">{{ slot.answer.text }}</div>
                <div class="answer-points-container">
                  <div class="answer-points">{{ slot.answer.points }}</div>
                </div>
              </ng-container>
            </div>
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
        padding: 10px;
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: center;
      }

      .answer-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        grid-template-rows: repeat(4, 1fr);
        grid-auto-flow: column;
        gap: 10px;
        width: 100%;
        height: 100%;
        min-height: 400px;
      }

      .answer-slot-container {
        perspective: 1000px;
        width: 100%;
        height: 100%;
        min-height: 80px;
      }

      .flipper {
        position: relative;
        width: 100%;
        height: 100%;
        transform-style: preserve-3d;
        /* transition handled by angular animation */
      }

      .front, .back {
        position: absolute;
        width: 100%;
        height: 100%;
        backface-visibility: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid #ffd700; /* Yellow border */
        box-shadow: inset 0 0 20px rgba(0,0,0,0.5);
        border-radius: 4px;
      }

      .front {
        background: linear-gradient(to bottom, #003366, #001a33); /* Dark blue gradient */
        z-index: 2;
        transform: rotateX(0deg);
      }

      .front.empty {
        background: #001a33; /* Darker for empty */
        border-color: #002244;
      }

      .back {
        background: linear-gradient(to bottom, #004488, #002244); /* Slightly lighter blue for answer */
        transform: rotateX(180deg);
        display: flex;
        justify-content: space-between;
        padding: 0;
      }

      .slot-number {
        font-size: 48px;
        font-weight: 900;
        color: #ffffff;
        text-shadow: 2px 2px 4px rgba(0,0,0,0.8);
        font-family: 'Arial Black', sans-serif;
        background: #002244;
        width: 70px;
        height: 50px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px solid #004488;
      }

      .answer-text {
        flex: 1;
        font-size: 24px;
        font-weight: bold;
        color: white;
        text-transform: uppercase;
        padding: 0 20px;
        text-align: left;
        text-shadow: 1px 1px 2px rgba(0,0,0,0.8);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .answer-points-container {
        width: 60px;
        height: 100%;
        background: linear-gradient(to bottom, #003366, #001a33);
        border-left: 3px solid #ffd700;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .answer-points {
        font-size: 32px;
        font-weight: bold;
        color: #ffffff;
        text-shadow: 1px 1px 2px rgba(0,0,0,0.8);
      }

      /* Responsive adjustments */
      @media (min-width: 1920px) {
        .answer-slot-container { min-height: 120px; }
        .slot-number { font-size: 64px; width: 90px; height: 70px; }
        .answer-text { font-size: 36px; }
        .answer-points { font-size: 48px; }
        .answer-points-container { width: 90px; }
      }

      @media (max-width: 1024px) {
        .answer-text { font-size: 18px; }
        .answer-points { font-size: 24px; }
        .slot-number { font-size: 32px; width: 50px; height: 40px; }
        .answer-points-container { width: 50px; }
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
    const totalSlots = 8;
    
    if (!this.currentRound) {
      this.answerSlots = Array.from({ length: totalSlots }, () => ({
        answer: null,
        revealed: false,
        slotNumber: null
      }));
      return;
    }

    // Sort answers by points (descending order)
    const sortedAnswers = [...this.currentRound.question.answers].sort(
      (a, b) => b.points - a.points
    );

    // Create 8 slots
    this.answerSlots = Array.from({ length: totalSlots }, (_, index) => {
      if (index < sortedAnswers.length) {
        const answer = sortedAnswers[index];
        const answerState = this.currentRound!.answerStates.find(
          (state) => state.answerId === answer.id
        );
        return {
          answer,
          revealed: answerState?.revealed || false,
          slotNumber: index + 1,
        };
      } else {
        return {
          answer: null,
          revealed: false,
          slotNumber: null // Empty slots don't have numbers
        };
      }
    });
  }
}
