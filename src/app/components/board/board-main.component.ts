import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { SyncService } from '../../services/sync.service';
import { QuestionDisplayComponent } from './question-display/question-display.component';
import { AnswerBoardComponent } from './answer-board/answer-board.component';
import { StrikeIndicatorComponent } from './strike-indicator/strike-indicator.component';
import { RoundInfoComponent } from './round-info/round-info.component';
import { IdleCardComponent } from './idle-card/idle-card.component';
import { WinnerCardComponent } from './winner-card/winner-card.component';
import { TeamScoreComponent } from '../shared/team-score/team-score.component';
import { ConnectionStatusComponent } from '../shared/connection-status/connection-status.component';
import { GameState } from '../../models/game-state';
import { Team } from '../../models/team';
import { Round } from '../../models/round';
import { GamePhase } from '../../models/game-phase';
import { SyncEventType } from '../../models/sync-event-type';
import { ConnectionInfo } from '../../models/connection-status';
import { SyncEvent } from '../../models/sync-event';

type TeamId = 'A' | 'B';

/** How one team panel is presented in the current state. */
interface TeamPanelView {
  buzzerState: 'idle' | 'ready' | 'buzzed';
  highlight: boolean;
  dimmed: boolean;
  tag: string;
}

/** A transient full-stage X (a new strike, or a face-off miss that lights no slot). */
interface BoardFlash {
  id: number;
  kind: 'strike' | 'miss';
}

const FLASH_DURATION_MS = 1100;

@Component({
  selector: 'app-board-main',
  templateUrl: './board-main.component.html',
  styleUrl: './board-main.component.scss',
  imports: [
    QuestionDisplayComponent,
    AnswerBoardComponent,
    StrikeIndicatorComponent,
    RoundInfoComponent,
    IdleCardComponent,
    WinnerCardComponent,
    TeamScoreComponent,
    ConnectionStatusComponent,
  ],
})
export class BoardMainComponent implements OnInit, OnDestroy {
  // Signals: the board is zoneless and renders nothing but the last host snapshot.
  gameState = signal<GameState | null>(null);
  teamA = signal<Team>({ id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'a' });
  teamB = signal<Team>({ id: 'B', name: 'Team B', totalScore: 0, buzzerKey: 'l' });
  currentRound = signal<Round | null>(null);
  gamePhase = signal<GamePhase | null>(null);
  questionVisible = signal<boolean>(false);
  connectionInfo = signal<ConnectionInfo>({
    status: 'disconnected',
    lastHeartbeat: null,
    latency: null,
  });

  /** Currently playing strike / face-off-miss flashes (normally zero or one). */
  flashes = signal<BoardFlash[]>([]);

  boardSettings = computed(() => {
    return (
      this.gameState()?.boardSettings || {
        highContrastMode: false,
        largeTextMode: false,
        showConnectionStatus: false,
      }
    );
  });

  /** 'round' = a round is on the board; 'over' = winner screen; 'idle' = title card. */
  mode = computed<'round' | 'idle' | 'over'>(() => {
    if (this.gamePhase() === GamePhase.GAME_OVER) {
      return 'over';
    }
    return this.currentRound() ? 'round' : 'idle';
  });

  winner = computed<TeamId | 'DRAW' | null>(() => {
    const state = this.gameState();
    if (!state || state.phase !== GamePhase.GAME_OVER) {
      return null;
    }
    if (state.gameWinner) {
      return state.gameWinner;
    }
    if (state.teamA.totalScore === state.teamB.totalScore) {
      return 'DRAW';
    }
    return state.teamA.totalScore > state.teamB.totalScore ? 'A' : 'B';
  });

  winnerName = computed(() => {
    const winner = this.winner();
    return winner === 'A' ? this.teamA().name : winner === 'B' ? this.teamB().name : '';
  });

  panelA = computed(() => this.teamPanel('A'));
  panelB = computed(() => this.teamPanel('B'));

  idleHeadline = computed(() => {
    const state = this.gameState();
    if (!state) {
      return 'Waiting for the host';
    }
    if (state.phase === GamePhase.SETUP) {
      return 'Get ready to play';
    }
    if (state.phase === GamePhase.BETWEEN_ROUNDS) {
      if (state.tiebreak) {
        return 'Tiebreak coming up';
      }
      if (state.roundNumber < state.roundLimit) {
        return `Round ${state.roundNumber + 1} coming up`;
      }
    }
    return 'Stand by';
  });

  idleDetail = computed(() => {
    const state = this.gameState();
    return state?.phase === GamePhase.BETWEEN_ROUNDS && state.tiebreak ? 'Sudden death' : '';
  });

  private destroy$ = new Subject<void>();
  private flashId = 0;
  private flashTimers = new Set<ReturnType<typeof setTimeout>>();

  constructor(private syncService: SyncService) {}

  ngOnInit(): void {
    // Initialize sync service as Board
    this.syncService.initializeBoard();

    this.syncService.connectionStatus$.pipe(takeUntil(this.destroy$)).subscribe((status) => {
      this.connectionInfo.set(status);
    });

    this.syncService.incomingEvents$.pipe(takeUntil(this.destroy$)).subscribe((event) => {
      this.handleSyncEvent(event);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.flashTimers.forEach((timer) => clearTimeout(timer));
    this.flashTimers.clear();
  }

  /**
   * Handles incoming sync events from Host
   */
  private handleSyncEvent(event: SyncEvent): void {
    // Full snapshots are the only state carrier. SyncService has already dropped
    // anything that does not come from the host this board is following.
    if (event.type !== SyncEventType.STATE_UPDATE) {
      return;
    }

    const newState = event.payload as GameState;
    if (!newState) {
      console.warn('[BoardMain] Received null gameState in STATE_UPDATE');
      return;
    }

    this.detectFlash(this.gameState(), newState);

    this.gameState.set(newState);
    this.teamA.set(newState.teamA);
    this.teamB.set(newState.teamB);
    this.currentRound.set(newState.currentRound);
    this.gamePhase.set(newState.phase);
    this.questionVisible.set(newState.questionVisible);
  }

  /**
   * A strike or a face-off miss that was just added (same session, same question,
   * counter up) gets a short full-stage X. Nothing flashes on the first snapshot,
   * on a refresh, on undo or when a new question is loaded.
   */
  private detectFlash(previous: GameState | null, next: GameState): void {
    const before = previous?.currentRound;
    const after = next.currentRound;
    if (!previous || !before || !after) {
      return;
    }
    if (previous.sessionId !== next.sessionId || before.question.id !== after.question.id) {
      return;
    }

    if (after.strikeCount > before.strikeCount) {
      this.showFlash('strike');
    } else if ((after.faceOffMisses ?? 0) > (before.faceOffMisses ?? 0)) {
      this.showFlash('miss');
    }
  }

  private showFlash(kind: BoardFlash['kind']): void {
    const id = ++this.flashId;
    this.flashes.set([{ id, kind }]);

    const timer = setTimeout(() => {
      this.flashTimers.delete(timer);
      this.flashes.update((list) => list.filter((flash) => flash.id !== id));
    }, FLASH_DURATION_MS);
    this.flashTimers.add(timer);
  }

  /** Buzzer lamp, highlight and edge tag for one team panel. */
  private teamPanel(teamId: TeamId): TeamPanelView {
    const view: TeamPanelView = { buzzerState: 'idle', highlight: false, dimmed: false, tag: '' };
    const phase = this.gamePhase();
    const round = this.currentRound();

    if (phase === GamePhase.GAME_OVER) {
      view.highlight = this.winner() === teamId;
      return view;
    }

    if (!round) {
      return view;
    }

    switch (phase) {
      case GamePhase.FACE_OFF:
      case GamePhase.DECISION: {
        const winner = round.faceOff?.winner;
        if (!winner) {
          view.buzzerState = phase === GamePhase.FACE_OFF && round.buzzersOpen ? 'ready' : 'idle';
        } else if (winner === teamId) {
          view.buzzerState = 'buzzed';
          view.highlight = true;
          view.tag = round.faceOff?.keyPressed === 'manual' ? 'In control' : 'Buzzed first';
        } else {
          view.dimmed = true;
        }
        break;
      }

      case GamePhase.PLAYING:
        if (round.playingTeam === teamId) {
          view.highlight = true;
          view.tag = 'Playing';
        }
        break;

      case GamePhase.STEAL:
        if (round.stealTeam === teamId) {
          view.highlight = true;
          view.tag = 'Steal';
        }
        break;

      case GamePhase.ROUND_ENDED:
        if (round.roundResult?.teamId === teamId) {
          view.highlight = true;
          view.tag = `+${round.roundResult.points}`;
        }
        break;
    }

    return view;
  }
}
