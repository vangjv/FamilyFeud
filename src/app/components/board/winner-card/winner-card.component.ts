import { Component, Input } from '@angular/core';
import { FitTextDirective } from '../../shared/fit-text/fit-text.directive';

/**
 * Game-over screen: "WINNER" over the team name (wording that works for singular
 * and plural names), or the draw variant, plus the final score line.
 */
@Component({
  selector: 'app-winner-card',
  standalone: true,
  imports: [FitTextDirective],
  template: `
    <section class="winner-card game-over-board" [class.draw]="draw" data-testid="board-winner" role="status">
      <div class="rays" aria-hidden="true"></div>
      @if (draw) {
        <p class="winner-kicker">Game over</p>
        <div class="winner-name-box">
          <h2 class="winner-name">It’s a draw</h2>
        </div>
      } @else {
        <p class="winner-kicker">Winner</p>
        <div class="winner-name-box" [appFitText]="winnerName" [fitMin]="0.35">
          <h2 class="winner-name">{{ winnerName }}</h2>
        </div>
      }
      <p class="final-score">Final score {{ scoreA }} – {{ scoreB }}</p>
    </section>
  `,
  styleUrl: './winner-card.component.scss',
})
export class WinnerCardComponent {
  @Input() winnerName = '';
  @Input() draw = false;
  @Input() scoreA = 0;
  @Input() scoreB = 0;
}
