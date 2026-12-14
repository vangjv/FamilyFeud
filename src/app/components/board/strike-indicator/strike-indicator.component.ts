import { Component, Input, OnChanges, SimpleChanges, signal } from '@angular/core';

/**
 * Three strike slots. Unused slots are dim outlines; a used slot is a lit red X.
 * Only the slot that was just added animates (after the big centre flash).
 */
@Component({
  selector: 'app-strike-indicator',
  standalone: true,
  template: `
    <div class="strike-indicator" role="img" [attr.aria-label]="'Strikes: ' + count() + ' of 3'">
      <h2 class="strike-label" aria-hidden="true">Strikes</h2>
      <div class="strike-display" aria-hidden="true">
        @for (strike of slots; track strike) {
          <div
            class="strike-symbol"
            [class.active]="strike <= count()"
            [class.just-hit]="strike === justHit()"
          >
            @if (strike <= count()) {
              <div class="strike-fill">
                <svg class="x-symbol" viewBox="0 0 100 100">
                  <path d="M22 22 L78 78 M78 22 L22 78" />
                </svg>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
  styleUrl: './strike-indicator.component.scss',
})
export class StrikeIndicatorComponent implements OnChanges {
  @Input() strikeCount = 0;

  readonly slots = [1, 2, 3];
  readonly count = signal(0);

  /** Slot number that was just lit by a +1 change (null otherwise). */
  readonly justHit = signal<number | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['strikeCount'];
    if (!change) {
      return;
    }

    const next = Math.min(3, Math.max(0, Math.floor(Number(this.strikeCount) || 0)));
    const previous = this.count();
    this.count.set(next);
    this.justHit.set(!change.firstChange && next === previous + 1 ? next : null);
  }
}
