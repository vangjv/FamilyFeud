import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { trigger, state, style, transition, animate } from '@angular/animations';

@Component({
  selector: 'app-strike-indicator',
  standalone: true,
  imports: [CommonModule],
  animations: [
    trigger('strikeAnimation', [
      state('inactive', style({
        transform: 'scale(1)',
        opacity: 0.3,
      })),
      state('active', style({
        transform: 'scale(1.2)',
        opacity: 1,
      })),
      transition('inactive => active', [
        animate('300ms ease-out')
      ]),
    ]),
  ],
  template: `
    <div class="strike-indicator">
      <h2 class="strike-label">STRIKES</h2>
      <div class="strike-display">
        <div
          *ngFor="let strike of [1, 2, 3]"
          class="strike-symbol"
          [class.active]="strike <= strikeCount"
          [@strikeAnimation]="strike <= strikeCount ? 'active' : 'inactive'"
        >
          <span class="x-symbol">X</span>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .strike-indicator {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        padding: 20px;
        background: linear-gradient(135deg, rgba(244, 67, 54, 0.2) 0%, rgba(211, 47, 47, 0.2) 100%);
        border-radius: 12px;
        border: 3px solid rgba(244, 67, 54, 0.5);
      }

      .strike-label {
        font-size: 28px;
        font-weight: bold;
        color: #f44336;
        text-transform: uppercase;
        letter-spacing: 3px;
        margin: 0;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
      }

      .strike-display {
        display: flex;
        gap: 24px;
        justify-content: center;
      }

      .strike-symbol {
        width: 100px;
        height: 100px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 4px solid #f44336;
        border-radius: 12px;
        background-color: rgba(255, 255, 255, 0.1);
        transition: all 0.3s ease;
      }

      .strike-symbol.active {
        background-color: #f44336;
        border-color: #d32f2f;
        box-shadow: 0 0 20px rgba(244, 67, 54, 0.8);
      }

      .x-symbol {
        font-size: 64px;
        font-weight: bold;
        color: #f44336;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
      }

      .strike-symbol.active .x-symbol {
        color: white;
      }

      /* 1080p optimization */
      @media (min-width: 1920px) {
        .strike-label {
          font-size: 32px;
        }

        .strike-symbol {
          width: 120px;
          height: 120px;
        }

        .x-symbol {
          font-size: 72px;
        }
      }

      /* 4K optimization */
      @media (min-width: 3840px) {
        .strike-indicator {
          padding: 40px;
          gap: 24px;
        }

        .strike-label {
          font-size: 48px;
        }

        .strike-display {
          gap: 32px;
        }

        .strike-symbol {
          width: 160px;
          height: 160px;
          border-width: 6px;
        }

        .x-symbol {
          font-size: 96px;
        }
      }

      /* Tablet and smaller */
      @media (max-width: 1024px) {
        .strike-label {
          font-size: 24px;
        }

        .strike-display {
          gap: 16px;
        }

        .strike-symbol {
          width: 80px;
          height: 80px;
        }

        .x-symbol {
          font-size: 48px;
        }
      }

      /* Mobile */
      @media (max-width: 768px) {
        .strike-indicator {
          padding: 16px;
        }

        .strike-label {
          font-size: 20px;
        }

        .strike-display {
          gap: 12px;
        }

        .strike-symbol {
          width: 60px;
          height: 60px;
          border-width: 3px;
        }

        .x-symbol {
          font-size: 36px;
        }
      }
    `,
  ],
})
export class StrikeIndicatorComponent implements OnChanges {
  @Input() strikeCount: number = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['strikeCount']) {
      // Ensure strike count is within valid range
      if (this.strikeCount < 0) {
        this.strikeCount = 0;
      } else if (this.strikeCount > 3) {
        this.strikeCount = 3;
      }
    }
  }
}
