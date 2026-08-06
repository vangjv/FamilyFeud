import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { Subject, takeUntil } from 'rxjs';
import { GameStateService } from '../../../services/game-state.service';
import { Team } from '../../../models/team';
import { KeyConflictResult } from '../../../models/key-conflict-result';

/**
 * Component for setting up team names and buzzer keys
 */
@Component({
  selector: 'app-team-setup',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule],
  template: `
    <mat-card class="team-setup game-card">
      <mat-card-header>
        <mat-card-title>Team Configuration</mat-card-title>
      </mat-card-header>
      <mat-card-content>

      <div class="teams-container">
        <!-- Team A Setup -->
        <div class="team-config">
          <h3>Team A</h3>
          <div class="form-group">
            <label for="teamAName">Team Name:</label>
            <input
              id="teamAName"
              type="text"
              [(ngModel)]="teamAName"
              (ngModelChange)="onTeamNameChange('A', $event)"
              maxlength="50"
              placeholder="Enter team name"
            />
          </div>
          <div class="form-group">
            <label for="teamAKey">Buzzer Key:</label>
            <input
              id="teamAKey"
              type="text"
              [(ngModel)]="teamAKey"
              (keydown)="onBuzzerKeyPress('A', $event)"
              maxlength="1"
              placeholder="Press a key"
              readonly
            />
            <small>Click and press a key</small>
          </div>
        </div>

        <!-- Team B Setup -->
        <div class="team-config">
          <h3>Team B</h3>
          <div class="form-group">
            <label for="teamBName">Team Name:</label>
            <input
              id="teamBName"
              type="text"
              [(ngModel)]="teamBName"
              (ngModelChange)="onTeamNameChange('B', $event)"
              maxlength="50"
              placeholder="Enter team name"
            />
          </div>
          <div class="form-group">
            <label for="teamBKey">Buzzer Key:</label>
            <input
              id="teamBKey"
              type="text"
              [(ngModel)]="teamBKey"
              (keydown)="onBuzzerKeyPress('B', $event)"
              maxlength="1"
              placeholder="Press a key"
              readonly
            />
            <small>Click and press a key</small>
          </div>
        </div>
      </div>

      <!-- Conflict Warning -->
      <div class="conflict-warning" *ngIf="conflictResult?.hasConflict">
        <p class="warning">⚠️ {{ conflictResult?.message }}</p>
      </div>
      </mat-card-content>
    </mat-card>
  `,
  styles: [
    `
      .team-setup {
        padding: 20px;
        background-color: #f5f5f5;
        border-radius: 8px;
        margin-bottom: 20px;
      }

      h2 {
        margin-top: 0;
        color: #333;
      }

      .teams-container {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
        margin-top: 20px;
      }

      .team-config {
        background-color: white;
        padding: 20px;
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
      }

      .team-config h3 {
        margin-top: 0;
        color: #2196f3;
      }

      .form-group {
        margin-bottom: 15px;
      }

      .form-group label {
        display: block;
        margin-bottom: 5px;
        font-weight: bold;
        color: #555;
      }

      .form-group input {
        width: 100%;
        padding: 8px 12px;
        border: 1px solid #ddd;
        border-radius: 4px;
        font-size: 14px;
        box-sizing: border-box;
      }

      .form-group input:focus {
        outline: none;
        border-color: #2196f3;
      }

      .form-group input[readonly] {
        background-color: #fafafa;
        cursor: pointer;
      }

      .form-group small {
        display: block;
        margin-top: 5px;
        color: #777;
        font-size: 12px;
      }

      .conflict-warning {
        margin-top: 20px;
        padding: 15px;
        background-color: #fff3cd;
        border: 1px solid #ffc107;
        border-radius: 4px;
      }

      .conflict-warning .warning {
        margin: 0;
        color: #856404;
        font-weight: bold;
      }

      @media (max-width: 768px) {
        .teams-container {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class TeamSetupComponent implements OnInit, OnDestroy {
  teamAName = 'Team A';
  teamBName = 'Team B';
  teamAKey = 'a';
  teamBKey = 'l';
  conflictResult: KeyConflictResult | null = null;

  private destroy$ = new Subject<void>();
  private clearWarningTimeout: any = null;

  constructor(private gameStateService: GameStateService) {}

  ngOnInit(): void {
    // Subscribe to team changes
    this.gameStateService.teamA$
      .pipe(takeUntil(this.destroy$))
      .subscribe((team: Team) => {
        this.teamAName = team.name;
        this.teamAKey = team.buzzerKey;
      });

    this.gameStateService.teamB$
      .pipe(takeUntil(this.destroy$))
      .subscribe((team: Team) => {
        this.teamBName = team.name;
        this.teamBKey = team.buzzerKey;
      });

    // Initialize game if not already initialized
    const currentState = this.gameStateService.getCurrentState();
    if (!currentState) {
      this.gameStateService.initializeGame();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();

    // Clear pending timeout if any
    if (this.clearWarningTimeout) {
      clearTimeout(this.clearWarningTimeout);
      this.clearWarningTimeout = null;
    }
  }

  /**
   * Handles team name changes
   */
  onTeamNameChange(teamId: 'A' | 'B', name: string): void {
    try {
      this.gameStateService.updateTeamName(teamId, name);
    } catch (error) {
      console.error('Failed to update team name', error);
    }
  }

  /**
   * Handles buzzer key press
   */
  onBuzzerKeyPress(teamId: 'A' | 'B', event: KeyboardEvent): void {
    event.preventDefault();

    const key = event.key;

    // Update via service before changing the displayed value. A duplicate key is
    // rejected by the game state, so keeping the prior display makes it clear
    // which distinct keys are actually armed for face-off.
    const result = this.gameStateService.updateBuzzerKey(teamId, key);
    this.conflictResult = result;

    if (!result.hasConflict) {
      if (teamId === 'A') {
        this.teamAKey = key;
      } else {
        this.teamBKey = key;
      }
    }

    // Clear any existing timeout
    if (this.clearWarningTimeout) {
      clearTimeout(this.clearWarningTimeout);
      this.clearWarningTimeout = null;
    }

    // Clear conflict warning after 5 seconds if no conflict
    if (!result.hasConflict) {
      this.clearWarningTimeout = setTimeout(() => {
        if (this.conflictResult && !this.conflictResult.hasConflict) {
          this.conflictResult = null;
        }
        this.clearWarningTimeout = null;
      }, 5000);
    }
  }
}
