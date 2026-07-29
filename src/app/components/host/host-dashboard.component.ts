import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTabsModule } from '@angular/material/tabs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Subject, takeUntil } from 'rxjs';
import { GameStateService } from '../../services/game-state.service';
import { SyncService } from '../../services/sync.service';
import { QuestionService } from '../../services/question.service';
import { TeamSetupComponent } from './team-setup/team-setup.component';
import { BoardSetupComponent } from './board-setup/board-setup.component';
import { QuestionLibraryComponent } from './question-library/question-library.component';
import { QuestionQueueComponent } from './question-queue/question-queue.component';
import { BuzzerControlPanelComponent } from './buzzer-control-panel/buzzer-control-panel.component';
import { AnswerControlPanelComponent } from './answer-control-panel/answer-control-panel.component';
import { ScoreControlPanelComponent } from './score-control-panel/score-control-panel.component';
import { TeamScoreComponent } from '../shared/team-score/team-score.component';
import { Team } from '../../models/team';
import { GameState } from '../../models/game-state';
import { GamePhase } from '../../models/game-phase';
import { SyncEventType } from '../../models/sync-event-type';

@Component({
  selector: 'app-host-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    MatTabsModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatSlideToggleModule,
    TeamSetupComponent,
    BoardSetupComponent,
    QuestionLibraryComponent,
    QuestionQueueComponent,
    BuzzerControlPanelComponent,
    AnswerControlPanelComponent,
    ScoreControlPanelComponent,
    TeamScoreComponent,
  ],
  templateUrl: './host-dashboard.component.html',
  styleUrl: './host-dashboard.component.scss'
})
export class HostDashboardComponent implements OnInit, OnDestroy {
  teamA: Team = { id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'a' };
  teamB: Team = { id: 'B', name: 'Team B', totalScore: 0, buzzerKey: 'l' };
  sessionId: string | null = null;
  queueLength: number = 0;
  questionVisible: boolean = true;
  hasQuestionLoaded: boolean = false;
  currentQuestionText: string | null = null;
  roundNumber = 0;
  maxRounds = 3;
  roundMultiplier = 1;
  gameWinner: 'A' | 'B' | 'DRAW' | null = null;
  gamePhase: GamePhase = GamePhase.SETUP;

  get canLoadNextQuestion(): boolean {
    return this.queueLength > 0 && !this.hasQuestionLoaded && this.gamePhase !== GamePhase.GAME_OVER;
  }

  get displayedRoundNumber(): number {
    if (this.hasQuestionLoaded) {
      return this.roundNumber || 1;
    }

    return Math.min(this.roundNumber + 1, this.maxRounds);
  }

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
          this.queueLength = state.questionQueue.length;
          this.questionVisible = state.questionVisible;
          this.hasQuestionLoaded = state.currentRound !== null;
          this.currentQuestionText = state.currentRound?.question.questionText || null;
          this.roundNumber = state.roundNumber;
          this.maxRounds = state.maxRounds;
          this.roundMultiplier = state.currentRound?.multiplier || Math.min(state.roundNumber + 1, state.maxRounds);
          this.gameWinner = state.gameWinner;
          this.gamePhase = state.phase;
        }
      });

    // Listen for state requests from Board
    this.syncService.incomingEvents$
      .pipe(takeUntil(this.destroy$))
      .subscribe((event) => {
        console.log('[HostDashboard] Received sync event:', event.type);
        if (event.type === SyncEventType.STATE_REQUEST) {
          console.log('[HostDashboard] STATE_REQUEST received, sending current state');
          const currentState = this.gameStateService.getCurrentState();
          if (currentState) {
            console.log('[HostDashboard] Sending state:', currentState);
            this.syncService.sendStateUpdate(currentState);
          } else {
            console.warn('[HostDashboard] No current state to send');
          }
        }
      });

    // Send initial state immediately after initialization
    // This ensures the Board gets the state even if it connects after Host starts
    const initialState = this.gameStateService.getCurrentState();
    console.log('[HostDashboard] Initial state:', initialState);
    if (initialState) {
      console.log('[HostDashboard] Sending initial state to Board');
      this.syncService.sendStateUpdate(initialState);
    } else {
      console.warn('[HostDashboard] No initial state available');
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Prevent accidental navigation away during active game
   * Per Phase 9 Task T160: Browser confirmation dialog on navigation
   */
  @HostListener('window:beforeunload', ['$event'])
  unloadNotification($event: BeforeUnloadEvent): void {
    const currentState = this.gameStateService.getCurrentState();

    // Only show confirmation if game is active (not in SETUP phase)
    if (currentState && currentState.phase !== GamePhase.SETUP) {
      $event.preventDefault();
      // Modern browsers require setting returnValue
      $event.returnValue = 'You have an active game. Are you sure you want to leave?';
    }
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

  loadNextQuestion(): void {
    if (!this.canLoadNextQuestion) return;
    this.gameStateService.loadNextFromQueue();
  }

  toggleQuestionVisibility(): void {
    this.gameStateService.toggleQuestionVisibility();
  }

  getGameWinnerName(): string {
    if (this.gameWinner === 'DRAW') return 'The game is a draw';
    if (this.gameWinner === 'A') return `${this.teamA.name} wins`;
    if (this.gameWinner === 'B') return `${this.teamB.name} wins`;
    return '';
  }
}
