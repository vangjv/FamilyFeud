import { Component, Input, OnChanges, SimpleChanges, signal } from '@angular/core';
import { Round } from '../../../models/round';
import { FitTextDirective } from '../../shared/fit-text/fit-text.directive';

interface AnswerSlot {
  /** Stable identity: question + answer id (or blank index). Tiles are never re-created within a question. */
  key: string;
  /** 1-based rank shown on the hidden face; null for a blank slot beyond the answer count. */
  slotNumber: number | null;
  revealed: boolean;
  /** Only populated while revealed, so a hidden answer never reaches the DOM. */
  text: string;
  points: number | null;
}

const TOTAL_SLOTS = 8;

/**
 * The 2 × 4 answer grid. Each tile is a two-faced card that turns with a CSS
 * transition, so it flips only when its own `revealed` flag changes (and flips
 * back if the host hides it again) and never on unrelated state updates.
 */
@Component({
  selector: 'app-answer-board',
  standalone: true,
  imports: [FitTextDirective],
  template: `
    <div class="answer-board">
      <div class="answer-grid">
        @for (slot of slots(); track slot.key) {
          <div class="answer-slot-container" [class.blank]="!slot.slotNumber">
            <div class="flipper" [class.revealed]="slot.revealed">
              <div class="front" [class.empty]="!slot.slotNumber">
                @if (slot.slotNumber) {
                  <div class="slot-number">{{ slot.slotNumber }}</div>
                }
              </div>
              <div class="back">
                @if (slot.revealed) {
                  <div class="answer-text" [appFitText]="slot.text" [fitMin]="0.55">
                    <span class="answer-text-inner">{{ slot.text }}</span>
                  </div>
                  <div class="answer-points-container">
                    <div class="answer-points">{{ slot.points }}</div>
                  </div>
                }
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styleUrl: './answer-board.component.scss',
})
export class AnswerBoardComponent implements OnChanges {
  @Input() currentRound: Round | null = null;

  readonly slots = signal<AnswerSlot[]>([]);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['currentRound']) {
      this.slots.set(this.buildSlots(this.currentRound));
    }
  }

  private buildSlots(round: Round | null): AnswerSlot[] {
    const questionId = round?.question.id ?? 'none';
    const answers = round
      ? [...round.question.answers].sort((a, b) => b.points - a.points).slice(0, TOTAL_SLOTS)
      : [];
    const revealedIds = new Set(
      (round?.answerStates ?? []).filter((state) => state.revealed).map((state) => state.answerId),
    );

    return Array.from({ length: TOTAL_SLOTS }, (_, index): AnswerSlot => {
      const answer = answers[index];
      if (!answer) {
        return { key: `${questionId}:blank-${index}`, slotNumber: null, revealed: false, text: '', points: null };
      }

      const revealed = revealedIds.has(answer.id);
      return {
        key: `${questionId}:${answer.id}`,
        slotNumber: index + 1,
        revealed,
        text: revealed ? answer.text : '',
        points: revealed ? answer.points : null,
      };
    });
  }
}
