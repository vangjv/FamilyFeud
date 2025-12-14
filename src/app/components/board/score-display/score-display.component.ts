import { Component, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { trigger, state, style, transition, animate } from '@angular/animations';
import { Team } from '../../../models/team';

@Component({
  selector: 'app-score-display',
  standalone: true,
  imports: [CommonModule],
  animations: [
    trigger('scoreUpdate', [
      state('normal', style({
        transform: 'scale(1)',
      })),
      state('updated', style({
        transform: 'scale(1.2)',
      })),
      transition('normal => updated', [
        animate('200ms ease-out')
      ]),
      transition('updated => normal', [
        animate('200ms ease-in')
      ]),
    ]),
  ],
  template: `
    <div class="score-display">
      <!-- Team Scores -->
      <div class="team-scores">
        <div class="team-score team-a">
          <div class="team-name">{{ teamA.name }}</div>
          <div 
            class="score-value" 
            [@scoreUpdate]="teamAAnimState"
            (@scoreUpdate.done)="onAnimationDone('A')"
          >
            {{ displayTeamAScore }}
          </div>
        </div>

        <div class="team-score team-b">
          <div class="team-name">{{ teamB.name }}</div>
          <div 
            class="score-value" 
            [@scoreUpdate]="teamBAnimState"
            (@scoreUpdate.done)="onAnimationDone('B')"
          >
            {{ displayTeamBScore }}
          </div>
        </div>
      </div>

      <!-- Round Points -->
      <div class="round-points" *ngIf="roundPoints > 0">
        <div class="round-points-label">Round Points</div>
        <div class="round-points-value">{{ roundPoints }}</div>
      </div>
    </div>
  `,
  styles: [
    `
      .score-display {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 20px;
      }

      .team-scores {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 32px;
      }

      .team-score {
        background: linear-gradient(135deg, rgba(25, 118, 210, 0.2) 0%, rgba(13, 71, 161, 0.2) 100%);
        border: 3px solid rgba(25, 118, 210, 0.5);
        border-radius: 12px;
        padding: 24px;
        text-align: center;
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
      }

      .team-score.team-a {
        background: linear-gradient(135deg, rgba(25, 118, 210, 0.2) 0%, rgba(13, 71, 161, 0.2) 100%);
        border-color: rgba(25, 118, 210, 0.5);
      }

      .team-score.team-b {
        background: linear-gradient(135deg, rgba(156, 39, 176, 0.2) 0%, rgba(123, 31, 162, 0.2) 100%);
        border-color: rgba(156, 39, 176, 0.5);
      }

      .team-name {
        font-size: 24px;
        font-weight: bold;
        color: #fff;
        text-transform: uppercase;
        letter-spacing: 2px;
        margin-bottom: 12px;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
      }

      .score-value {
        font-size: 56px;
        font-weight: bold;
        color: #ffd700;
        text-shadow: 0 3px 6px rgba(0, 0, 0, 0.5);
        transition: transform 0.2s ease;
      }

      .round-points {
        background: linear-gradient(135deg, rgba(76, 175, 80, 0.2) 0%, rgba(56, 142, 60, 0.2) 100%);
        border: 3px solid rgba(76, 175, 80, 0.5);
        border-radius: 12px;
        padding: 20px;
        text-align: center;
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
      }

      .round-points-label {
        font-size: 20px;
        font-weight: bold;
        color: #fff;
        text-transform: uppercase;
        letter-spacing: 2px;
        margin-bottom: 8px;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
      }

      .round-points-value {
        font-size: 48px;
        font-weight: bold;
        color: #ffd700;
        text-shadow: 0 3px 6px rgba(0, 0, 0, 0.5);
      }

      /* 1080p optimization */
      @media (min-width: 1920px) {
        .team-name {
          font-size: 28px;
        }

        .score-value {
          font-size: 64px;
        }

        .round-points-label {
          font-size: 24px;
        }

        .round-points-value {
          font-size: 56px;
        }
      }

      /* 4K optimization */
      @media (min-width: 3840px) {
        .score-display {
          gap: 40px;
          padding: 40px;
        }

        .team-scores {
          gap: 48px;
        }

        .team-score {
          padding: 40px;
          border-width: 5px;
        }

        .team-name {
          font-size: 40px;
          margin-bottom: 16px;
        }

        .score-value {
          font-size: 96px;
        }

        .round-points {
          padding: 32px;
          border-width: 5px;
        }

        .round-points-label {
          font-size: 32px;
        }

        .round-points-value {
          font-size: 72px;
        }
      }

      /* Tablet */
      @media (max-width: 1024px) {
        .team-scores {
          gap: 16px;
        }

        .team-score {
          padding: 16px;
        }

        .team-name {
          font-size: 20px;
        }

        .score-value {
          font-size: 42px;
        }

        .round-points-label {
          font-size: 18px;
        }

        .round-points-value {
          font-size: 36px;
        }
      }

      /* Mobile */
      @media (max-width: 768px) {
        .team-scores {
          grid-template-columns: 1fr;
          gap: 12px;
        }

        .team-score {
          padding: 12px;
        }

        .team-name {
          font-size: 18px;
        }

        .score-value {
          font-size: 32px;
        }

        .round-points {
          padding: 12px;
        }

        .round-points-label {
          font-size: 16px;
        }

        .round-points-value {
          font-size: 28px;
        }
      }
    `,
  ],
})
export class ScoreDisplayComponent implements OnChanges, OnDestroy {
  @Input() teamA!: Team;
  @Input() teamB!: Team;
  @Input() roundPoints: number = 0;

  displayTeamAScore: number = 0;
  displayTeamBScore: number = 0;

  teamAAnimState: 'normal' | 'updated' = 'normal';
  teamBAnimState: 'normal' | 'updated' = 'normal';

  private animationTimer: number | null = null;
  private scoreAnimationInterval: number | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['teamA'] && !changes['teamA'].firstChange) {
      const oldScore = changes['teamA'].previousValue?.totalScore || 0;
      const newScore = this.teamA.totalScore;
      if (oldScore !== newScore) {
        this.animateScoreChange('A', oldScore, newScore);
      }
    } else if (changes['teamA'] && changes['teamA'].firstChange) {
      this.displayTeamAScore = this.teamA.totalScore;
    }

    if (changes['teamB'] && !changes['teamB'].firstChange) {
      const oldScore = changes['teamB'].previousValue?.totalScore || 0;
      const newScore = this.teamB.totalScore;
      if (oldScore !== newScore) {
        this.animateScoreChange('B', oldScore, newScore);
      }
    } else if (changes['teamB'] && changes['teamB'].firstChange) {
      this.displayTeamBScore = this.teamB.totalScore;
    }
  }

  /**
   * Animates score change with count-up effect
   */
  private animateScoreChange(teamId: 'A' | 'B', fromScore: number, toScore: number): void {
    // Clear any existing animation
    if (this.scoreAnimationInterval) {
      clearInterval(this.scoreAnimationInterval);
      this.scoreAnimationInterval = null;
    }

    const duration = 1000; // 1 second
    const steps = 30;
    const increment = (toScore - fromScore) / steps;
    let currentStep = 0;

    // Trigger animation state
    if (teamId === 'A') {
      this.teamAAnimState = 'updated';
    } else {
      this.teamBAnimState = 'updated';
    }

    this.scoreAnimationInterval = setInterval(() => {
      currentStep++;
      const newValue = Math.round(fromScore + (increment * currentStep));
      
      if (teamId === 'A') {
        this.displayTeamAScore = newValue;
      } else {
        this.displayTeamBScore = newValue;
      }

      if (currentStep >= steps) {
        if (this.scoreAnimationInterval) {
          clearInterval(this.scoreAnimationInterval);
          this.scoreAnimationInterval = null;
        }
        // Set final value
        if (teamId === 'A') {
          this.displayTeamAScore = toScore;
        } else {
          this.displayTeamBScore = toScore;
        }
      }
    }, duration / steps);
  }

  ngOnDestroy(): void {
    // Clean up timers to prevent memory leaks
    if (this.animationTimer) {
      clearTimeout(this.animationTimer);
      this.animationTimer = null;
    }
    if (this.scoreAnimationInterval) {
      clearInterval(this.scoreAnimationInterval);
      this.scoreAnimationInterval = null;
    }
  }

  /**
   * Resets animation state after animation completes
   */
  onAnimationDone(teamId: 'A' | 'B'): void {
    if (this.animationTimer) {
      clearTimeout(this.animationTimer);
    }

    this.animationTimer = setTimeout(() => {
      if (teamId === 'A') {
        this.teamAAnimState = 'normal';
      } else {
        this.teamBAnimState = 'normal';
      }
    }, 100);
  }
}
