import { Component, OnInit, OnDestroy, computed, signal, Signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { SyncService } from '../../services/sync.service';
import { BoardSettingsService } from '../../services/board-settings.service';
import { QuestionDisplayComponent } from './question-display/question-display.component';
import { AnswerBoardComponent } from './answer-board/answer-board.component';
import { StrikeIndicatorComponent } from './strike-indicator/strike-indicator.component';
import { ScoreDisplayComponent } from './score-display/score-display.component';
import { TeamScoreComponent } from '../shared/team-score/team-score.component';
import { ConnectionStatusComponent } from '../shared/connection-status/connection-status.component';
import { GameState } from '../../models/game-state';
import { BoardSettings } from '../../models/board-settings';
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
    ScoreDisplayComponent,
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
  connectionInfo = signal<ConnectionInfo>({
    status: 'disconnected',
    lastHeartbeat: null,
    latency: null,
  });

  // Board settings for accessibility (injected from service)
  boardSettings!: Signal<BoardSettings>;

  private destroy$ = new Subject<void>();

  constructor(
    private syncService: SyncService,
    private boardSettingsService: BoardSettingsService
  ) {
    // Initialize board settings after injection
    this.boardSettings = this.boardSettingsService.boardSettings;
  }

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
   * Toggle high contrast mode
   */
  toggleHighContrast(): void {
    this.boardSettingsService.toggleHighContrast();
  }

  /**
   * Toggle large text mode
   */
  toggleLargeText(): void {
    this.boardSettingsService.toggleLargeText();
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
    switch (event.type) {
      case SyncEventType.STATE_UPDATE:
        // Full state update - replace entire state
        // Animation reset: Angular's change detection will automatically
        // re-render components with new state, effectively resetting any
        // in-progress animations when the state is replaced
        console.log('[BoardMain] Processing STATE_UPDATE:', event.payload);
        const newState = event.payload as GameState;
        this.gameState.set(newState);
        if (newState) {
          this.teamA.set(newState.teamA);
          this.teamB.set(newState.teamB);
          this.currentRound.set(newState.currentRound);
          this.gamePhase.set(newState.phase);
          console.log('[BoardMain] State successfully updated:', {
            phase: newState.phase,
            teamA: newState.teamA.name,
            teamB: newState.teamB.name,
            hasRound: !!newState.currentRound
          });
        } else {
          console.warn('[BoardMain] Received null gameState in STATE_UPDATE');
        }
        break;

      case SyncEventType.TEAM_NAME_CHANGED:
        // Handle team name change
        if (this.gameState()) {
          const { teamId, name } = event.payload;
          if (teamId === 'A') {
            this.teamA.update(team => ({ ...team, name }));
          } else {
            this.teamB.update(team => ({ ...team, name }));
          }
        }
        break;

      case SyncEventType.QUESTION_LOADED:
        // Question loaded - update current round
        const state = this.gameState();
        if (state) {
          this.currentRound.set(state.currentRound);
          this.gamePhase.set(state.phase);
        }
        console.log('[Board] Question loaded');
        break;

      case SyncEventType.FACE_OFF_STARTED:
        // Face-off started
        if (this.gameState()) {
          this.gamePhase.set(GamePhase.FACE_OFF);
        }
        console.log('[Board] Face-off started');
        break;

      case SyncEventType.FACE_OFF_WINNER:
        // Face-off winner determined
        if (this.gameState() && event.payload) {
          // Update current round with face-off result
          if (this.currentRound()) {
            this.currentRound.update(round => ({
              ...round!,
              faceOff: event.payload.faceOffResult,
            }));
          }
          this.gamePhase.set(GamePhase.DECISION);
        }
        console.log('[Board] Face-off winner:', event.payload);
        break;

      case SyncEventType.DECISION_MADE:
        // Decision made (Play/Pass)
        if (this.gameState() && event.payload) {
          if (this.currentRound()) {
            this.currentRound.update(round => ({
              ...round!,
              decision: event.payload.decision,
              playingTeam: event.payload.playingTeam,
            }));
          }
          this.gamePhase.set(GamePhase.PLAYING);
        }
        console.log('[Board] Decision made:', event.payload);
        break;

      case SyncEventType.ANSWER_REVEALED:
        // Answer revealed
        const round = this.currentRound();
        if (round && event.payload) {
          const answerStateIndex = round.answerStates.findIndex(
            (state) => state.answerId === event.payload.answerId
          );
          if (answerStateIndex !== -1) {
            const updatedAnswerStates = [...round.answerStates];
            updatedAnswerStates[answerStateIndex] = {
              ...updatedAnswerStates[answerStateIndex],
              revealed: true,
            };
            this.currentRound.set({
              ...round,
              answerStates: updatedAnswerStates,
              roundPoints: event.payload.roundPoints,
            });
          }
        }
        console.log('[Board] Answer revealed:', event.payload);
        break;

      case SyncEventType.STRIKE_ADDED:
        // Strike added
        if (this.currentRound() && event.payload) {
          this.currentRound.update(round => ({
            ...round!,
            strikeCount: event.payload.strikeCount,
          }));
        }
        console.log('[Board] Strike added:', event.payload);
        break;

      case SyncEventType.POINTS_AWARDED:
        // Points awarded to team
        if (this.gameState() && event.payload) {
          const teamId = event.payload.teamId;
          if (teamId === 'A') {
            this.teamA.update(team => ({
              ...team,
              totalScore: event.payload.newScore,
            }));
          } else {
            this.teamB.update(team => ({
              ...team,
              totalScore: event.payload.newScore,
            }));
          }
          // Clear current round
          this.currentRound.set(null);
          this.gamePhase.set(GamePhase.ROUND_ENDED);
        }
        console.log('[Board] Points awarded:', event.payload);
        break;

      case SyncEventType.TEAM_SCORE_CHANGED:
        // Manual team score update
        if (this.gameState() && event.payload) {
          const teamId = event.payload.teamId;
          if (teamId === 'A') {
            this.teamA.update(team => ({
              ...team,
              totalScore: event.payload.newScore,
            }));
          } else {
            this.teamB.update(team => ({
              ...team,
              totalScore: event.payload.newScore,
            }));
          }
        }
        console.log('[Board] Team score changed:', event.payload);
        break;

      case SyncEventType.HEARTBEAT:
        // Heartbeat already handled by connection status
        break;

      default:
        console.log('[Board] Unhandled event type:', event.type);
    }
  }
}
