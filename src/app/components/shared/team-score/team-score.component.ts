import { Component, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Shared component for displaying team name and score
 * Used by both Host and Board windows
 */
@Component({
  selector: 'app-team-score',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="score-container">
      <!-- Buzzer Indicator Area (Above Score) -->
      <div class="indicator-area">
        <div *ngIf="buzzerState === 'ready'" class="buzzer-icon-wrapper pulsing">
          <img src="button-press.svg" alt="Ready to Buzz" class="buzzer-icon">
        </div>
        <div *ngIf="buzzerState === 'buzzed'" class="buzzer-icon-wrapper buzzed">
          <span class="buzzed-emoji">🚨</span>
        </div>
      </div>

      <!-- Score Box -->
      <div class="team-score" [class.team-a]="teamId === 'A'" [class.team-b]="teamId === 'B'" [class.score-updated]="scoreUpdated">
        <div class="team-name">{{ teamName }}</div>
        <div class="team-points">{{ score }}</div>
      </div>
    </div>
  `,
  styles: [
    `
      .score-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        width: 100%;
      }

      .indicator-area {
        height: 50px;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .buzzer-icon-wrapper {
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .buzzer-icon {
        width: 40px;
        height: 40px;
        filter: drop-shadow(0 0 5px rgba(255, 255, 255, 0.5));
      }

      .buzzed-emoji {
        font-size: 40px;
        line-height: 1;
        filter: drop-shadow(0 0 10px rgba(255, 0, 0, 0.8));
      }

      .pulsing {
        animation: pulse 1s ease-in-out infinite alternate;
      }

      .buzzed {
        animation: flash 0.5s ease-in-out infinite alternate;
      }

      @keyframes pulse {
        from { transform: scale(1); opacity: 0.8; }
        to { transform: scale(1.1); opacity: 1; }
      }

      @keyframes flash {
        from { transform: scale(1); filter: brightness(1); }
        to { transform: scale(1.1); filter: brightness(1.5); }
      }

      .team-score {
        padding: 16px;
        border-radius: 16px;
        text-align: center;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        width: 100%;
        box-sizing: border-box;
        position: relative;
        overflow: hidden;
        transition: transform 0.2s;
      }

      .team-score:hover {
        transform: translateY(-2px);
      }

      .team-score.team-a {
        background: linear-gradient(135deg, #1976d2 0%, #1565c0 100%);
        color: white;
        border: 1px solid rgba(255,255,255,0.1);
      }

      .team-score.team-b {
        background: linear-gradient(135deg, #d32f2f 0%, #c62828 100%);
        color: white;
        border: 1px solid rgba(255,255,255,0.1);
      }

      .team-name {
        font-size: 1.2rem;
        font-weight: 500;
        margin-bottom: 4px;
        text-transform: uppercase;
        letter-spacing: 1px;
        opacity: 0.9;
      }

      .team-points {
        display: inline-block;
        font-size: 3rem;
        font-weight: 700;
        line-height: 1;
        text-shadow: 0 2px 4px rgba(0,0,0,0.2);
      }

      .team-score.score-updated .team-points {
        animation: score-award 1200ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }

      @keyframes score-award {
        0% { transform: scale(1); color: white; }
        45% { transform: scale(1.24); color: #ffd700; }
        100% { transform: scale(1); color: white; }
      }
    `,
  ],
})
export class TeamScoreComponent implements OnChanges, OnDestroy {
  @Input() teamId: 'A' | 'B' = 'A';
  @Input() teamName = '';
  @Input() score = 0;
  @Input() buzzerState: 'idle' | 'ready' | 'buzzed' = 'idle';

  scoreUpdated = false;
  private scoreAnimationTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    const scoreChange = changes['score'];
    if (!scoreChange || scoreChange.firstChange || scoreChange.previousValue === scoreChange.currentValue) return;

    this.scoreUpdated = false;
    requestAnimationFrame(() => {
      this.scoreUpdated = true;
      if (this.scoreAnimationTimer) clearTimeout(this.scoreAnimationTimer);
      this.scoreAnimationTimer = setTimeout(() => {
        this.scoreUpdated = false;
        this.scoreAnimationTimer = null;
      }, 1200);
    });
  }

  ngOnDestroy(): void {
    if (this.scoreAnimationTimer) clearTimeout(this.scoreAnimationTimer);
  }
}
