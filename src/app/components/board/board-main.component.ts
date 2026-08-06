import { Component, OnInit, OnDestroy, computed, signal, Signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { SyncService } from '../../services/sync.service';
import { QuestionDisplayComponent } from './question-display/question-display.component';
import { AnswerBoardComponent } from './answer-board/answer-board.component';
import { StrikeIndicatorComponent } from './strike-indicator/strike-indicator.component';
import { TeamScoreComponent } from '../shared/team-score/team-score.component';
import { ConnectionStatusComponent } from '../shared/connection-status/connection-status.component';
import { GameState } from '../../models/game-state';
import { Team } from '../../models/team';
import { Round } from '../../models/round';
import { GamePhase } from '../../models/game-phase';
import { SyncEventType } from '../../models/sync-event-type';
import { ConnectionInfo } from '../../models/connection-status';

@Component({
  selector: 'app-board-main',
  templateUrl: './board-main.component.html',
  styleUrl: './board-main.component.scss',
  imports: [
    CommonModule,
    QuestionDisplayComponent,
    AnswerBoardComponent,
    StrikeIndicatorComponent,
    TeamScoreComponent,
    ConnectionStatusComponent,
  ],
})
export class BoardMainComponent implements OnInit, OnDestroy {
  // Using signals for reactive state management in zoneless change detection
  gameState = signal<GameState | null>(null);
  teamA = signal<Team>({ id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'a' });
  teamB = signal<Team>({ id: 'B', name: 'Team B', totalScore: 0, buzzerKey: 'l' });
  currentRound = signal<Round | null>(null);
  gamePhase = signal<GamePhase | null>(null);
  questionVisible = signal<boolean>(true);
  connectionInfo = signal<ConnectionInfo>({
    status: 'disconnected',
    lastHeartbeat: null,
    latency: null,
  });

  // Board settings for accessibility (derived from game state)
  boardSettings = computed(() => {
    return this.gameState()?.boardSettings || {
      highContrastMode: false,
      largeTextMode: false,
      showConnectionStatus: true
    };
  });

  private destroy$ = new Subject<void>();

  constructor(
    private syncService: SyncService
  ) {}

  ngOnInit(): void {
    console.log('[BoardMain] Initializing board component');

    // Initialize sync service as Board
    this.syncService.initializeBoard();

    // Subscribe to connection status
    this.syncService.connectionStatus$
      .pipe(takeUntil(this.destroy$))
      .subscribe((status) => {
        console.log('[BoardMain] Connection status updated:', status);
        this.connectionInfo.set(status);
      });

    // Subscribe to incoming sync events
    this.syncService.incomingEvents$
      .pipe(takeUntil(this.destroy$))
      .subscribe((event) => {
        console.log('[BoardMain] Received sync event:', event.type);
        this.handleSyncEvent(event);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Helper to determine buzzer state for a team
   */
  getBuzzerState(teamId: 'A' | 'B'): 'idle' | 'ready' | 'buzzed' {
    const phase = this.gamePhase();
    const round = this.currentRound();

    // Only relevant during FACE_OFF or DECISION phases
    if (phase !== GamePhase.FACE_OFF && phase !== GamePhase.DECISION) {
      return 'idle';
    }

    // If no winner yet, both teams are ready to buzz
    if (!round?.faceOff?.winner) {
      return 'ready';
    }

    // If there is a winner, show 'buzzed' for the winner only
    if (round.faceOff.winner === teamId) {
      return 'buzzed';
    }

    return 'idle';
  }

  /**
   * Handles incoming sync events from Host
   */
  private handleSyncEvent(event: any): void {
    console.log('[BoardMain] Handling sync event:', event.type, event);
    if (event.type !== SyncEventType.STATE_UPDATE) {
      // State updates are sent for every host mutation. Delta messages are retained
      // for diagnostics, but applying both made a late delta overwrite a newer,
      // complete round snapshot (for example, showing STEAL with only one strike).
      return;
    }

    const newState = event.payload as GameState;
    if (!newState) {
      console.warn('[BoardMain] Received null gameState in STATE_UPDATE');
      return;
    }

    this.gameState.set(newState);
    this.teamA.set(newState.teamA);
    this.teamB.set(newState.teamB);
    this.currentRound.set(newState.currentRound);
    this.gamePhase.set(newState.phase);
    this.questionVisible.set(newState.questionVisible);
  }
}
