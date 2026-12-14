import { Component, Input } from '@angular/core';

/**
 * Line under the title card while no round is on the board
 * (before the first round, between rounds, or before the host has connected).
 */
@Component({
  selector: 'app-idle-card',
  standalone: true,
  template: `
    <section class="idle-card" data-testid="board-idle" role="status">
      <p class="idle-headline">{{ headline }}</p>
      @if (detail) {
        <p class="idle-detail">{{ detail }}</p>
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        height: 100%;
      }

      .idle-card {
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: calc(10 * var(--u));
        text-align: center;
        text-transform: uppercase;
      }

      p {
        margin: 0;
      }

      .idle-headline {
        padding: calc(14 * var(--u)) calc(64 * var(--u));
        border-top: calc(3 * var(--u)) solid var(--ff-gold, #f5c518);
        border-bottom: calc(3 * var(--u)) solid var(--ff-gold, #f5c518);
        background: linear-gradient(90deg, transparent, rgba(31, 111, 214, 0.35) 20% 80%, transparent);
        color: var(--ff-text, #f2f5ff);
        font-size: calc(64 * var(--u));
        font-weight: 700;
        letter-spacing: 0.16em;
        animation: idle-in 600ms ease-out;
      }

      .idle-detail {
        color: var(--ff-gold, #f5c518);
        font-size: calc(32 * var(--u));
        font-weight: 700;
        letter-spacing: 0.3em;
      }

      @keyframes idle-in {
        from {
          opacity: 0;
          letter-spacing: 0.3em;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .idle-headline {
          animation: none;
        }
      }
    `,
  ],
})
export class IdleCardComponent {
  @Input() headline = '';
  @Input() detail = '';
}
