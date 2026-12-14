import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { MatIconModule } from '@angular/material/icon';
import { GameStateService } from '../../services/game-state.service';
import { HostSessionService } from '../../services/host-session.service';
import { HostNotificationService } from '../../services/host-notification.service';
import { HostShortcutService } from '../../services/host-shortcut.service';
import { TeamSetupComponent } from './team-setup/team-setup.component';
import { BoardSetupComponent } from './board-setup/board-setup.component';
import { GameLifecycleComponent } from './game-lifecycle/game-lifecycle.component';
import { QuestionLibraryComponent } from './question-library/question-library.component';
import { QuestionQueueComponent } from './question-queue/question-queue.component';
import { BuzzerControlPanelComponent } from './buzzer-control-panel/buzzer-control-panel.component';
import { AnswerControlPanelComponent } from './answer-control-panel/answer-control-panel.component';
import { ScoreControlPanelComponent } from './score-control-panel/score-control-panel.component';
import { SoundboardComponent } from './soundboard/soundboard.component';
import { NextStepBarComponent } from './live/next-step-bar.component';
import { Team } from '../../models/team';
import { GamePhase } from '../../models/game-phase';

const DEFAULT_TEAM_A: Team = { id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'a' };
const DEFAULT_TEAM_B: Team = { id: 'B', name: 'Team B', totalScore: 0, buzzerKey: 'l' };

/** Class on <html> that scopes every host-only global style (see styles.scss). */
const HOST_APP_CLASS = 'host-app';

const LIVE_TAB = 0;
const QUESTIONS_TAB = 1;
const SETUP_TAB = 2;

/**
 * Host console shell: header (undo, open board), compact score strip and the three
 * tabs. The Game Control tab is the one-screen live console:
 * next-step bar, answer sheet, control column (control / strikes / corrections) and
 * the soundboard strip.
 */
@Component({
  selector: 'app-host-dashboard',
  standalone: true,
  imports: [
    MatTabsModule,
    MatIconModule,
    TeamSetupComponent,
    BoardSetupComponent,
    GameLifecycleComponent,
    QuestionLibraryComponent,
    QuestionQueueComponent,
    BuzzerControlPanelComponent,
    AnswerControlPanelComponent,
    ScoreControlPanelComponent,
    SoundboardComponent,
    NextStepBarComponent,
  ],
  templateUrl: './host-dashboard.component.html',
  styleUrl: './host-dashboard.component.scss',
})
export class HostDashboardComponent implements OnInit, OnDestroy {
  private readonly gameStateService = inject(GameStateService);
  private readonly hostSession = inject(HostSessionService);
  private readonly notifications = inject(HostNotificationService);
  protected readonly shortcuts = inject(HostShortcutService);

  protected readonly GamePhase = GamePhase;

  /** 'pending' | 'active' | 'standby' — the console is rendered only when 'active'. */
  readonly hostRole = this.hostSession.hostRole;
  readonly takingOver = signal(false);

  /** Selected tab: 0 Game Control, 1 Questions, 2 Setup. */
  readonly tabIndex = signal(LIVE_TAB);

  readonly state = this.gameStateService.state;
  readonly canUndo = this.gameStateService.canUndo;
  readonly undoLabel = this.gameStateService.undoLabel;

  readonly teamA = computed(() => this.state()?.teamA ?? DEFAULT_TEAM_A);
  readonly teamB = computed(() => this.state()?.teamB ?? DEFAULT_TEAM_B);
  readonly gamePhase = computed(() => this.state()?.phase ?? GamePhase.SETUP);
  readonly round = computed(() => this.state()?.currentRound ?? null);
  readonly queueLength = computed(() => this.state()?.questionQueue.length ?? 0);
  readonly maxRounds = computed(() => this.state()?.maxRounds ?? 3);

  /** Round shown in the header: the loaded round, otherwise the upcoming one. */
  readonly displayedRoundNumber = computed(() => {
    const state = this.state();
    if (!state) return 1;
    return state.currentRound ? state.roundNumber || 1 : state.roundNumber + 1;
  });

  readonly roundMultiplier = computed(() => {
    const state = this.state();
    if (!state) return 1;
    if (state.currentRound) return state.currentRound.multiplier;
    return state.tiebreak ? 1 : Math.min(state.roundNumber + 1, 3);
  });

  /** Team highlighted in the score strip, and why. */
  readonly controlTeam = computed<'A' | 'B' | null>(() => {
    const round = this.round();
    switch (this.gamePhase()) {
      case GamePhase.DECISION:
        return round?.faceOff?.winner ?? null;
      case GamePhase.PLAYING:
        return round?.playingTeam ?? null;
      case GamePhase.STEAL:
        return round?.stealTeam ?? null;
      default:
        return null;
    }
  });

  readonly controlLabel = computed(() => {
    switch (this.gamePhase()) {
      case GamePhase.DECISION:
        return 'Buzzed first';
      case GamePhase.PLAYING:
        return 'Playing';
      case GamePhase.STEAL:
        return 'Stealing';
      default:
        return '';
    }
  });

  private boardWindow: Window | null = null;

  constructor() {
    // Keyboard shortcuts only act while the live console is the visible tab.
    effect(() => {
      this.shortcuts.setEnabled(this.hostRole() === 'active' && this.tabIndex() === LIVE_TAB);
    });
  }

  ngOnInit(): void {
    document.documentElement.classList.add(HOST_APP_CLASS);

    // Decides whether this tab is the active host or a standby tab; the active host
    // restores the saved game and starts broadcasting (see HostSessionService).
    void this.hostSession.start();
  }

  ngOnDestroy(): void {
    this.shortcuts.setEnabled(false);
    document.documentElement.classList.remove(HOST_APP_CLASS);
  }

  /**
   * Prevent accidental navigation away during active game
   * Per Phase 9 Task T160: Browser confirmation dialog on navigation
   */
  @HostListener('window:beforeunload', ['$event'])
  unloadNotification($event: BeforeUnloadEvent): void {
    const currentState = this.gameStateService.getCurrentState();

    // Only the active host with a game in progress needs the prompt.
    if (
      this.hostRole() === 'active' &&
      currentState &&
      currentState.phase !== GamePhase.SETUP
    ) {
      $event.preventDefault();
      // Modern browsers require setting returnValue
      $event.returnValue = 'You have an active game. Are you sure you want to leave?';
    }
  }

  async takeOver(): Promise<void> {
    this.takingOver.set(true);
    try {
      await this.hostSession.takeOver();
    } finally {
      this.takingOver.set(false);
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
      this.notifications.error(
        'The board window could not be opened. Allow pop-ups for this site and try again.'
      );
    }
  }

  undo(): void {
    this.gameStateService.undo();
  }

  /** Jump requested by the next-step bar ("Open Questions", "New game in Setup"). */
  openTab(tab: 'questions' | 'setup'): void {
    this.tabIndex.set(tab === 'questions' ? QUESTIONS_TAB : SETUP_TAB);
  }
}
