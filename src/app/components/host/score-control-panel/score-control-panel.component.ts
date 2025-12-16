import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { Subject, takeUntil } from 'rxjs';
import { GameStateService } from '../../../services/game-state.service';
import { Round } from '../../../models/round';
import { Team } from '../../../models/team';

@Component({
  selector: 'app-score-control-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
  ],
  template: `
    <mat-card class="score-control-panel game-card card-red">
      <mat-card-header>
        <mat-card-title>Score & Strike Control</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <!-- Strike Control -->
        <div class="strike-section">
          <h3>Strikes</h3>
          <div class="strike-display">
            <span
              *ngFor="let strike of [1, 2, 3]"
              class="strike-indicator"
              [class.active]="strike <= strikeCount"
            >
              X
            </span>
          </div>
          <button
            mat-raised-button
            color="warn"
            [disabled]="!currentRound || strikeCount >= 3"
            (click)="addStrike()"
          >
            <mat-icon>close</mat-icon>
            Add Strike
          </button>
        </div>

        <!-- Award Points Section -->
        <div class="award-section">
          <h3>Award Round Points</h3>
          <p class="round-points-info">
            Points to Award: <strong>{{ roundPoints }}</strong>
          </p>
          <div class="award-buttons">
            <button
              mat-raised-button
              color="primary"
              [disabled]="!currentRound"
              (click)="awardPoints('A')"
            >
              <mat-icon>emoji_events</mat-icon>
              Award to {{ teamA?.name || 'Team A' }}
            </button>
            <button
              mat-raised-button
              color="accent"
              [disabled]="!currentRound"
              (click)="awardPoints('B')"
            >
              <mat-icon>emoji_events</mat-icon>
              Award to {{ teamB?.name || 'Team B' }}
            </button>
          </div>
        </div>

        <!-- Manual Score Override -->
        <div class="manual-override-section">
          <h3>Manual Score Override</h3>
          <div class="override-controls">
            <div class="team-override">
              <mat-form-field>
                <mat-label>{{ teamA?.name || 'Team A' }} Score</mat-label>
                <input
                  matInput
                  type="number"
                  [(ngModel)]="teamAScoreOverride"
                  min="0"
                />
              </mat-form-field>
              <button
                mat-raised-button
                color="primary"
                (click)="updateScore('A')"
              >
                Update
              </button>
            </div>
            <div class="team-override">
              <mat-form-field>
                <mat-label>{{ teamB?.name || 'Team B' }} Score</mat-label>
                <input
                  matInput
                  type="number"
                  [(ngModel)]="teamBScoreOverride"
                  min="0"
                />
              </mat-form-field>
              <button
                mat-raised-button
                color="accent"
                (click)="updateScore('B')"
              >
                Update
              </button>
            </div>
          </div>
        </div>
      </mat-card-content>
    </mat-card>
  `,
  styles: [
    `
      .score-control-panel {
        margin: 0;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      mat-card-content {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 32px;
      }

      h3 {
        margin: 0 0 16px 0;
        font-size: 18px;
        font-weight: 600;
        color: #333;
      }

      .strike-section {
        text-align: center;
      }

      .strike-display {
        display: flex;
        justify-content: center;
        gap: 16px;
        margin: 16px 0;
        font-size: 48px;
        font-weight: bold;
      }

      .strike-indicator {
        width: 80px;
        height: 80px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 4px solid #ddd;
        border-radius: 8px;
        color: #ddd;
        transition: all 0.3s ease;
      }

      .strike-indicator.active {
        background-color: #f44336;
        color: white;
        border-color: #d32f2f;
        transform: scale(1.1);
      }

      .strike-section button {
        margin-top: 16px;
      }

      .award-section {
        text-align: center;
      }

      .round-points-info {
        font-size: 20px;
        margin: 16px 0;
        padding: 12px;
        background-color: #e3f2fd;
        border-radius: 8px;
      }

      .round-points-info strong {
        font-size: 28px;
        color: #1976d2;
      }

      .award-buttons {
        display: flex;
        gap: 16px;
        justify-content: center;
        margin-top: 16px;
        flex-wrap: wrap;
      }

      .award-buttons button {
        min-width: 200px;
      }

      .manual-override-section {
        border-top: 2px solid #eee;
        padding-top: 24px;
      }

      .override-controls {
        display: flex;
        gap: 24px;
        justify-content: center;
        flex-wrap: wrap;
      }

      .team-override {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      mat-form-field {
        width: 180px;
      }

      button mat-icon {
        margin-right: 4px;
      }
    `,
  ],
})
export class ScoreControlPanelComponent implements OnInit, OnDestroy {
  currentRound: Round | null = null;
  strikeCount: number = 0;
  roundPoints: number = 0;
  teamA: Team | null = null;
  teamB: Team | null = null;

  teamAScoreOverride: number = 0;
  teamBScoreOverride: number = 0;

  private destroy$ = new Subject<void>();

  constructor(private gameStateService: GameStateService) {}

  ngOnInit(): void {
    // Subscribe to current round changes
    this.gameStateService.currentRound$
      .pipe(takeUntil(this.destroy$))
      .subscribe((round) => {
        this.currentRound = round;
        this.strikeCount = round?.strikeCount || 0;
        this.roundPoints = round?.roundPoints || 0;
      });

    // Subscribe to team changes
    this.gameStateService.teamA$
      .pipe(takeUntil(this.destroy$))
      .subscribe((team) => {
        this.teamA = team;
        this.teamAScoreOverride = team.totalScore;
      });

    this.gameStateService.teamB$
      .pipe(takeUntil(this.destroy$))
      .subscribe((team) => {
        this.teamB = team;
        this.teamBScoreOverride = team.totalScore;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Adds a strike to the current round
   */
  addStrike(): void {
    try {
      this.gameStateService.addStrike();
    } catch (error) {
      console.error('Error adding strike:', error);
      alert(error instanceof Error ? error.message : 'Failed to add strike');
    }
  }

  /**
   * Awards round points to a team
   */
  awardPoints(teamId: 'A' | 'B'): void {
    try {
      this.gameStateService.awardPoints(teamId);
    } catch (error) {
      console.error('Error awarding points:', error);
      alert(error instanceof Error ? error.message : 'Failed to award points');
    }
  }

  /**
   * Updates a team's score manually
   */
  updateScore(teamId: 'A' | 'B'): void {
    try {
      const newScore =
        teamId === 'A' ? this.teamAScoreOverride : this.teamBScoreOverride;
      this.gameStateService.updateTeamScore(teamId, newScore);
    } catch (error) {
      console.error('Error updating score:', error);
      alert(error instanceof Error ? error.message : 'Failed to update score');
    }
  }
}
