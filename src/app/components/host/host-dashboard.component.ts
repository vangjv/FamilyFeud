import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { GameStateService } from '../../services/game-state.service';
import { SyncService } from '../../services/sync.service';
import { QuestionService } from '../../services/question.service';
import { TeamSetupComponent } from './team-setup/team-setup.component';
import { QuestionLibraryComponent } from './question-library/question-library.component';
import { QuestionQueueComponent } from './question-queue/question-queue.component';
import { BuzzerControlPanelComponent } from './buzzer-control-panel/buzzer-control-panel.component';
import { AnswerControlPanelComponent } from './answer-control-panel/answer-control-panel.component';
import { ScoreControlPanelComponent } from './score-control-panel/score-control-panel.component';
import { TeamScoreComponent } from '../shared/team-score/team-score.component';
import { Team } from '../../models/team';
import { GameState } from '../../models/game-state';

@Component({
  selector: 'app-host-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    TeamSetupComponent,
    QuestionLibraryComponent,
    QuestionQueueComponent,
    BuzzerControlPanelComponent,
    AnswerControlPanelComponent,
    ScoreControlPanelComponent,
    TeamScoreComponent,
  ],
  template: `
    <div class="host-dashboard">
      <header class="dashboard-header">
        <h1>Family Feud - Host Dashboard</h1>
        <button class="open-board-button" (click)="openBoard()">
          🖥️ Open Board Window
        </button>
      </header>

      <!-- Team Scores -->
      <div class="scores-section">
        <app-team-score
          [teamId]="'A'"
          [teamName]="teamA.name"
          [score]="teamA.totalScore"
        ></app-team-score>
        <app-team-score
          [teamId]="'B'"
          [teamName]="teamB.name"
          [score]="teamB.totalScore"
        ></app-team-score>
      </div>

      <!-- Team Setup -->
      <app-team-setup></app-team-setup>

      <!-- Question Library -->
      <app-question-library></app-question-library>

      <!-- Question Queue -->
      <app-question-queue></app-question-queue>

      <!-- Buzzer Control Panel -->
      <app-buzzer-control-panel></app-buzzer-control-panel>

      <!-- Answer Control Panel -->
      <app-answer-control-panel></app-answer-control-panel>

      <!-- Score Control Panel -->
      <app-score-control-panel></app-score-control-panel>

      <!-- Session Info -->
      <div class="session-info" *ngIf="sessionId">
        <p><strong>Session ID:</strong> {{ sessionId }}</p>
      </div>
    </div>
  `,
  styles: [
    `
      .host-dashboard {
        padding: 20px;
        max-width: 1400px;
        margin: 0 auto;
        background-color: #fafafa;
        min-height: 100vh;
      }

      .dashboard-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 30px;
        padding: 20px;
        background-color: white;
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
      }

      .dashboard-header h1 {
        margin: 0;
        color: #333;
      }

      .open-board-button {
        padding: 12px 24px;
        background-color: #2196f3;
        color: white;
        border: none;
        border-radius: 4px;
        font-size: 16px;
        font-weight: bold;
        cursor: pointer;
        transition: background-color 0.3s;
      }

      .open-board-button:hover {
        background-color: #1976d2;
      }

      .open-board-button:active {
        transform: scale(0.98);
      }

      .scores-section {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
        margin-bottom: 30px;
      }

      .session-info {
        margin-top: 20px;
        padding: 15px;
        background-color: white;
        border-radius: 8px;
        text-align: center;
      }

      .session-info p {
        margin: 0;
        color: #666;
        font-family: monospace;
      }

      @media (max-width: 768px) {
        .dashboard-header {
          flex-direction: column;
          gap: 15px;
        }

        .scores-section {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class HostDashboardComponent implements OnInit, OnDestroy {
  teamA: Team = { id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'a' };
  teamB: Team = { id: 'B', name: 'Team B', totalScore: 0, buzzerKey: 'l' };
  sessionId: string | null = null;

  private destroy$ = new Subject<void>();
  private boardWindow: Window | null = null;

  constructor(
    private gameStateService: GameStateService,
    private syncService: SyncService,
    private questionService: QuestionService
  ) {
    // Wire up services to avoid circular dependencies
    this.gameStateService.setSyncService(this.syncService);
    this.gameStateService.setQuestionService(this.questionService);
    this.questionService.setGameStateService(this.gameStateService);
  }

  ngOnInit(): void {
    // Initialize the game
    const currentState = this.gameStateService.getCurrentState();
    if (!currentState) {
      this.sessionId = this.gameStateService.initializeGame();
    } else {
      this.sessionId = currentState.sessionId;
    }

    // Initialize sync service as Host
    if (this.sessionId) {
      this.syncService.initializeHost(this.sessionId);
      this.syncService.setSessionId(this.sessionId);
    }

    // Subscribe to team changes
    this.gameStateService.teamA$
      .pipe(takeUntil(this.destroy$))
      .subscribe((team) => {
        this.teamA = team;
      });

    this.gameStateService.teamB$
      .pipe(takeUntil(this.destroy$))
      .subscribe((team) => {
        this.teamB = team;
      });

    // Subscribe to game state changes and sync to Board
    this.gameStateService.gameState$
      .pipe(takeUntil(this.destroy$))
      .subscribe((state) => {
        if (state) {
          this.syncService.sendStateUpdate(state);
        }
      });

    // Listen for state requests from Board
    this.syncService.incomingEvents$
      .pipe(takeUntil(this.destroy$))
      .subscribe((event) => {
        if (event.type === 'STATE_REQUEST') {
          const currentState = this.gameStateService.getCurrentState();
          if (currentState) {
            this.syncService.sendStateUpdate(currentState);
          }
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Opens the Board window in a popup
   */
  openBoard(): void {
    const width = 1920;
    const height = 1080;
    const features = `width=${width},height=${height},toolbar=no,menubar=no,location=no,status=no,scrollbars=no`;

    this.boardWindow = window.open('/board', 'FamilyFeudBoard', features);

    if (!this.boardWindow) {
      // TODO: Replace with proper notification service in future enhancement
      console.error('[HostDashboard] Failed to open Board window - popup may be blocked');
      // Temporary fallback to alert for MVP
      alert(
        'Failed to open Board window. Please check your popup blocker settings.'
      );
    }
  }
}
