import { Component, Input, OnChanges, SimpleChanges, signal } from '@angular/core';
import { FitTextDirective } from '../fit-text/fit-text.directive';

/**
 * Shared component for displaying team name and score.
 * Used by the Host header (`variant="compact"`, the default) and by the projector
 * Board (`variant="board"`, sized in stage units and with control highlights).
 */
@Component({
  selector: 'app-team-score',
  standalone: true,
  imports: [FitTextDirective],
  template: `
    <div
      class="score-container"
      [class.variant-board]="variant === 'board'"
      [class.is-highlight]="highlight"
      [class.is-dimmed]="dimmed"
      [attr.data-buzzer]="buzzerState"
    >
      <!-- Buzzer lamp: armed (pulsing outline) or lit (this team has control) -->
      <div class="indicator-area">
        @if (buzzerState === 'ready') {
          <div class="buzzer-icon-wrapper pulsing"><span class="buzzer-lamp"></span></div>
        }
        @if (buzzerState === 'buzzed') {
          <div class="buzzer-icon-wrapper buzzed"><span class="buzzer-lamp buzzed-emoji"></span></div>
        }
      </div>

      <div class="team-score" [class.team-a]="teamId === 'A'" [class.team-b]="teamId === 'B'">
        @if (tag) {
          <div class="team-tag">{{ tag }}</div>
        }
        <div class="team-name" [appFitText]="teamName" [fitMin]="0.5">
          <span class="team-name-text">{{ teamName }}</span>
        </div>
        @for (key of [pulseKey()]; track key) {
          <div class="team-points" [class.score-pop]="key > 0">{{ score }}</div>
        }
      </div>
    </div>
  `,
  styleUrl: './team-score.component.scss',
})
export class TeamScoreComponent implements OnChanges {
  @Input() teamId: 'A' | 'B' = 'A';
  @Input() teamName = '';
  @Input() score = 0;
  @Input() buzzerState: 'idle' | 'ready' | 'buzzed' = 'idle';

  /** 'compact' = host header tile (default); 'board' = projector panel in stage units. */
  @Input() variant: 'compact' | 'board' = 'compact';

  /** Luminous gold frame: this team has control / is playing / won. */
  @Input() highlight = false;

  /** Recede slightly (the other team has control). */
  @Input() dimmed = false;

  /** Short label shown on the panel edge, e.g. "BUZZED FIRST", "PLAYING". */
  @Input() tag = '';

  /**
   * Incremented on every score change. The points element is keyed on it, so it is
   * re-created and its CSS animation restarts without timers (zoneless-safe).
   */
  readonly pulseKey = signal(0);

  ngOnChanges(changes: SimpleChanges): void {
    const scoreChange = changes['score'];
    if (scoreChange && !scoreChange.firstChange && scoreChange.previousValue !== scoreChange.currentValue) {
      this.pulseKey.update((key) => key + 1);
    }
  }
}
