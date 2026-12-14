import { Component, Input, OnChanges, SimpleChanges, signal } from '@angular/core';

/**
 * Round / multiplier / bank box, e.g. "ROUND 2 · DOUBLE POINTS" over the round total.
 */
@Component({
  selector: 'app-round-info',
  standalone: true,
  template: `
    <div class="round-score-display" [class.tiebreak]="isTiebreak">
      <span class="label">
        <span class="round-name">{{ isTiebreak ? 'Tiebreak' : 'Round ' + roundNumber }}</span>
        @if (bonusLabel) {
          <span class="round-bonus"> · {{ bonusLabel }}</span>
        }
      </span>
      @for (key of [pulseKey()]; track key) {
        <span class="value" [class.value-pop]="key > 0">{{ points }}</span>
      }
    </div>
  `,
  styleUrl: './round-info.component.scss',
})
export class RoundInfoComponent implements OnChanges {
  @Input() roundNumber = 1;
  @Input() multiplier = 1;
  @Input() isTiebreak = false;
  @Input() points = 0;

  /** Bumped when the bank changes so the number re-plays its pop (zoneless-safe, no timers). */
  readonly pulseKey = signal(0);

  get bonusLabel(): string {
    if (this.isTiebreak) {
      return 'Sudden death';
    }
    switch (this.multiplier) {
      case 1:
        return '';
      case 2:
        return 'Double points';
      case 3:
        return 'Triple points';
      default:
        return `Points ×${this.multiplier}`;
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['points'];
    if (change && !change.firstChange && change.previousValue !== change.currentValue) {
      this.pulseKey.update((key) => key + 1);
    }
  }
}
