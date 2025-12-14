import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { SyncService } from '../../services/sync.service';
import { TeamScoreComponent } from '../shared/team-score/team-score.component';
import { QuestionDisplayComponent } from './question-display/question-display.component';
import { GameState } from '../../models/game-state';
import { Team } from '../../models/team';
import { Round } from '../../models/round';
import { GamePhase } from '../../models/game-phase';
import { SyncEventType } from '../../models/sync-event-type';
import { ConnectionInfo } from '../../models/connection-status';

@Component({
  selector: 'app-board-main',
  standalone: true,
  imports: [CommonModule, TeamScoreComponent, QuestionDisplayComponent],
  template: `
    <div class="board-main">
      <!-- Connection Status -->
      <div class="connection-status" [class.connected]="connectionInfo.status === 'connected'">
        <span *ngIf="connectionInfo.status === 'connected'">● Connected</span>
        <span *ngIf="connectionInfo.status === 'disconnected'">● Disconnected</span>
        <span *ngIf="connectionInfo.status === 'reconnecting'">● Reconnecting...</span>
        <span *ngIf="connectionInfo.status === 'error'">● Error</span>
      </div>

      <!-- Header -->
      <header class="board-header">
        <h1>Family Feud</h1>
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

      <!-- Game Content Area -->
      <div class="game-content">
        <p *ngIf="!gameState" class="waiting-message">
          Waiting for host to start game...
        </p>
        
        <!-- Question Display -->
        <app-question-display
          *ngIf="gameState"
          [currentRound]="currentRound"
          [gamePhase]="gamePhase"
          [teamAName]="teamA.name"
          [teamBName]="teamB.name">
        </app-question-display>
      </div>
    </div>
  `,
  styles: [
    `
      .board-main {
        padding: 20px;
        background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
        color: #fff;
        min-height: 100vh;
        font-family: 'Arial', sans-serif;
      }

      .connection-status {
        position: fixed;
        top: 10px;
        right: 10px;
        padding: 8px 16px;
        background-color: rgba(244, 67, 54, 0.9);
        border-radius: 20px;
        font-size: 14px;
        font-weight: bold;
        z-index: 1000;
      }

      .connection-status.connected {
        background-color: rgba(76, 175, 80, 0.9);
      }

      .board-header {
        text-align: center;
        margin-bottom: 40px;
      }

      .board-header h1 {
        font-size: 64px;
        font-weight: bold;
        text-transform: uppercase;
        letter-spacing: 4px;
        margin: 0;
        text-shadow: 0 0 20px rgba(33, 150, 243, 0.5);
        color: #ffd700;
      }

      .scores-section {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 40px;
        margin: 40px auto;
        max-width: 1200px;
      }

      .game-content {
        max-width: 1400px;
        margin: 60px auto;
        text-align: center;
      }

      .waiting-message {
        font-size: 32px;
        color: #ccc;
        margin: 100px 0;
      }

      .game-info {
        background-color: rgba(255, 255, 255, 0.1);
        padding: 30px;
        border-radius: 8px;
        font-size: 20px;
      }

      .game-info p {
        margin: 10px 0;
        font-family: monospace;
      }

      @media (max-width: 1024px) {
        .board-header h1 {
          font-size: 48px;
        }

        .scores-section {
          gap: 20px;
        }
      }

      @media (max-width: 768px) {
        .board-header h1 {
          font-size: 36px;
        }

        .scores-section {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class BoardMainComponent implements OnInit, OnDestroy {
  gameState: GameState | null = null;
  teamA: Team = { id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'a' };
  teamB: Team = { id: 'B', name: 'Team B', totalScore: 0, buzzerKey: 'l' };
  currentRound: Round | null = null;
  gamePhase: GamePhase | null = null;
  connectionInfo: ConnectionInfo = {
    status: 'disconnected',
    lastHeartbeat: null,
    latency: null,
  };

  private destroy$ = new Subject<void>();

  constructor(private syncService: SyncService) {}

  ngOnInit(): void {
    // Initialize sync service as Board
    this.syncService.initializeBoard();

    // Subscribe to connection status
    this.syncService.connectionStatus$
      .pipe(takeUntil(this.destroy$))
      .subscribe((status) => {
        this.connectionInfo = status;
      });

    // Subscribe to incoming sync events
    this.syncService.incomingEvents$
      .pipe(takeUntil(this.destroy$))
      .subscribe((event) => {
        this.handleSyncEvent(event);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Handles incoming sync events from Host
   */
  private handleSyncEvent(event: any): void {
    switch (event.type) {
      case SyncEventType.STATE_UPDATE:
        // Full state update - replace entire state
        this.gameState = event.payload as GameState;
        if (this.gameState) {
          this.teamA = this.gameState.teamA;
          this.teamB = this.gameState.teamB;
          this.currentRound = this.gameState.currentRound;
          this.gamePhase = this.gameState.phase;
        }
        console.log('[Board] State updated', this.gameState);
        break;

      case SyncEventType.TEAM_NAME_CHANGED:
        // Handle team name change
        if (this.gameState) {
          const { teamId, name } = event.payload;
          if (teamId === 'A') {
            this.teamA = { ...this.teamA, name };
          } else {
            this.teamB = { ...this.teamB, name };
          }
        }
        break;

      case SyncEventType.QUESTION_LOADED:
        // Question loaded - update current round
        if (this.gameState) {
          this.currentRound = this.gameState.currentRound;
          this.gamePhase = this.gameState.phase;
        }
        console.log('[Board] Question loaded');
        break;

      case SyncEventType.FACE_OFF_STARTED:
        // Face-off started
        if (this.gameState) {
          this.gamePhase = GamePhase.FACE_OFF;
        }
        console.log('[Board] Face-off started');
        break;

      case SyncEventType.FACE_OFF_WINNER:
        // Face-off winner determined
        if (this.gameState && event.payload) {
          // Update current round with face-off result
          if (this.currentRound) {
            this.currentRound = {
              ...this.currentRound,
              faceOff: event.payload.faceOffResult,
            };
          }
          this.gamePhase = GamePhase.DECISION;
        }
        console.log('[Board] Face-off winner:', event.payload);
        break;

      case SyncEventType.DECISION_MADE:
        // Decision made (Play/Pass)
        if (this.gameState && event.payload) {
          if (this.currentRound) {
            this.currentRound = {
              ...this.currentRound,
              decision: event.payload.decision,
              playingTeam: event.payload.playingTeam,
            };
          }
          this.gamePhase = GamePhase.PLAYING;
        }
        console.log('[Board] Decision made:', event.payload);
        break;

      case SyncEventType.HEARTBEAT:
        // Heartbeat already handled by connection status
        break;

      default:
        console.log('[Board] Unhandled event type:', event.type);
    }
  }
}
