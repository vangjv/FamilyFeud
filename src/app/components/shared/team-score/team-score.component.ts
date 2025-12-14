import { Component, Input } from '@angular/core';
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
    <div class="team-score" [class.team-a]="teamId === 'A'" [class.team-b]="teamId === 'B'">
      <div class="team-name">{{ teamName }}</div>
      <div class="team-points">{{ score }}</div>
    </div>
  `,
  styles: [
    `
      .team-score {
        padding: 20px;
        border-radius: 8px;
        text-align: center;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      }

      .team-score.team-a {
        background-color: #2196f3;
        color: white;
      }

      .team-score.team-b {
        background-color: #f44336;
        color: white;
      }

      .team-name {
        font-size: 24px;
        font-weight: bold;
        margin-bottom: 10px;
      }

      .team-points {
        font-size: 48px;
        font-weight: bold;
      }
    `,
  ],
})
export class TeamScoreComponent {
  @Input() teamId: 'A' | 'B' = 'A';
  @Input() teamName = '';
  @Input() score = 0;
}
