import { Injectable, computed, inject, signal } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { GameState } from '../models/game-state';
import { Team } from '../models/team';
import { Round } from '../models/round';
import { RoundResult } from '../models/round-result';
import { GamePhase } from '../models/game-phase';
import { RoundPhase } from '../models/round-phase';
import { AnswerState } from '../models/answer-state';
import { ActionResult, OK } from '../models/action-result';
import {
  detectKeyConflict,
  normalizeBuzzerKey,
  validateBuzzerKey,
} from '../utils/key-conflict-detector';
import { KeyConflictResult } from '../models/key-conflict-result';
import { BoardSettings } from '../models/board-settings';
import { BuzzerService } from './buzzer.service';
import { QuestionService } from './question.service';
import { AudioService } from './audio.service';
import { HostNotificationService } from './host-notification.service';
import { HistoryEntry } from './persistence.service';

type TeamId = 'A' | 'B';

export interface NewGameOptions {
  /** Keep team names and buzzer keys (default true) */
  keepTeams?: boolean;
  /** Keep the question queue (default true) */
  keepQueue?: boolean;
}

export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 10;
export const MAX_SCORE = 99999;
export const MAX_MULTIPLIER = 3;
export const UNDO_LIMIT = 50;

const other = (teamId: TeamId): TeamId => (teamId === 'A' ? 'B' : 'A');

/**
 * Service that manages the complete game state.
 * This is the single source of truth for the Host window.
 * All state mutations happen through this service.
 *
 * Conventions
 * - Actions return an ActionResult and NEVER throw for a guard failure. A rejected
 *   action changes nothing, shows a host notification and returns
 *   `{ ok: false, error }`. (Team name / buzzer key edits return their error without
 *   a notification because the setup form shows it inline.)
 * - Every gameplay action pushes an undo snapshot first; `undo()` restores it.
 * - Broadcasting to the board and saving to localStorage are done by
 *   HostSessionService, which subscribes to `gameState$`.
 */
@Injectable({
  providedIn: 'root',
})
export class GameStateService {
  private readonly buzzerService = inject(BuzzerService);
  private readonly questionService = inject(QuestionService);
  private readonly audioService = inject(AudioService);
  private readonly notifications = inject(HostNotificationService);

  private readonly DEFAULT_TEAM_A: Team = {
    id: 'A',
    name: 'Team A',
    totalScore: 0,
    buzzerKey: 'a',
  };

  private readonly DEFAULT_TEAM_B: Team = {
    id: 'B',
    name: 'Team B',
    totalScore: 0,
    buzzerKey: 'l',
  };

  private readonly DEFAULT_BOARD_SETTINGS: BoardSettings = {
    highContrastMode: false,
    largeTextMode: false,
    showConnectionStatus: false,
  };

  /** A second Add Strike within this many ms of the previous one is ignored. */
  strikeDebounceMs = 400;
  private lastStrikeAt = 0;
  private lastFaceOffMissAt = 0;

  // ── State ────────────────────────────────────────────────────────────────

  private gameStateSubject = new BehaviorSubject<GameState | null>(null);
  public gameState$: Observable<GameState | null> = this.gameStateSubject.asObservable();

  private readonly stateSignal = signal<GameState | null>(null);
  /** Signal mirror of `gameState$`. */
  public readonly state = this.stateSignal.asReadonly();

  // ── Undo history ─────────────────────────────────────────────────────────

  private readonly historySignal = signal<HistoryEntry[]>([]);
  private canUndoSubject = new BehaviorSubject<boolean>(false);
  private undoLabelSubject = new BehaviorSubject<string | null>(null);

  /** True when there is at least one action to undo. */
  public readonly canUndo = computed(() => this.historySignal().length > 0);
  public readonly canUndo$: Observable<boolean> = this.canUndoSubject.asObservable();

  /** Label of the action `undo()` would revert, e.g. "Reveal: Bone"; null when nothing to undo. */
  public readonly undoLabel = computed(() => this.historySignal().at(-1)?.label ?? null);
  public readonly undoLabel$: Observable<string | null> = this.undoLabelSubject.asObservable();

  // ── Derived state (signals) ──────────────────────────────────────────────

  /** True when a round is loaded and every answer is face-up. */
  public readonly allAnswersRevealed = computed(() => {
    const round = this.stateSignal()?.currentRound;
    return !!round && round.answerStates.every((answer) => answer.revealed);
  });

  /** True when no further regular round can be loaded (roundNumber >= roundLimit). */
  public readonly isFinalRound = computed(() => {
    const state = this.stateSignal();
    return !!state && state.roundNumber >= state.roundLimit;
  });

  /** True when `startTiebreak()` is currently legal. */
  public readonly canStartTiebreak = computed(() => {
    const state = this.stateSignal();
    return !!state && this.tiebreakAllowed(state);
  });

  /** True when `finishGame()` is currently legal. */
  public readonly canFinishGame = computed(() => {
    const state = this.stateSignal();
    return (
      !!state &&
      state.roundNumber >= state.roundLimit &&
      (state.phase === GamePhase.ROUND_ENDED || state.phase === GamePhase.BETWEEN_ROUNDS)
    );
  });

  /** True when a question can be loaded right now (library "Load" / queue "Next"). */
  public readonly canLoadQuestion = computed(() => {
    const state = this.stateSignal();
    if (!state || state.phase === GamePhase.GAME_OVER) return false;
    if (state.currentRound && state.phase !== GamePhase.ROUND_ENDED) return false;
    return state.roundNumber < state.roundLimit;
  });

  /** IDs of questions already scored in this game. */
  public readonly usedQuestionIds = computed(
    () => new Set(this.stateSignal()?.usedQuestionIds ?? [])
  );

  /** IDs of questions currently in the queue. */
  public readonly queuedQuestionIds = computed(
    () => new Set(this.stateSignal()?.questionQueue ?? [])
  );

  constructor() {
    // Root-level buzz handling: a buzz is recorded even when the Game Control tab
    // (and its components) is not rendered.
    this.buzzerService.buzzerPressed$.subscribe((buzz) => {
      const result = this.recordFaceOffWinner(buzz.teamId, buzz.timestamp, buzz.keyPressed);
      if (result.ok) {
        this.audioService.play('buzzer');
      }
    });
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────

  /**
   * Starts a brand-new session with default teams and settings and an empty
   * history. Prefer `newGame()` once a game exists.
   * @returns The newly created game session ID
   */
  initializeGame(): string {
    const sessionId = this.generateSessionId();
    const initialState: GameState = {
      sessionId,
      phase: GamePhase.SETUP,
      teamA: { ...this.DEFAULT_TEAM_A },
      teamB: { ...this.DEFAULT_TEAM_B },
      currentRound: null,
      questionQueue: [],
      usedQuestionIds: [],
      roundNumber: 0,
      maxRounds: 3,
      roundLimit: 3,
      tiebreak: false,
      gameWinner: null,
      boardSettings: { ...this.DEFAULT_BOARD_SETTINGS },
      questionVisible: false,
      lastUpdated: Date.now(),
    };

    this.setHistory([]);
    this.updateState(initialState);
    return sessionId;
  }

  /**
   * Replaces the whole state with a previously saved game (host reload / takeover).
   * Buzzers are left disarmed: a restored FACE_OFF needs "open buzzers" again.
   * Queue entries whose question no longer exists in the library are dropped.
   */
  restore(saved: { state: GameState; history?: HistoryEntry[] }): void {
    const state = this.normalize(saved.state);
    this.buzzerService.deactivateBuzzers();
    this.setHistory((saved.history ?? []).slice(-UNDO_LIMIT));
    this.updateState({
      ...state,
      questionQueue: state.questionQueue.filter((id) => !!this.questionService.getQuestionById(id)),
      lastUpdated: Date.now(),
    });
  }

  /** Disarms the buzzers without touching the state (this tab stopped hosting). */
  suspend(): void {
    this.buzzerService.deactivateBuzzers();
  }

  /**
   * Starts a new game: scores, round number, used questions, tiebreak and undo
   * history are zeroed. Board settings and the rounds setting are always kept.
   * Legal in every phase. Not undoable.
   */
  newGame(options: NewGameOptions = {}): ActionResult {
    const current = this.gameStateSubject.value;
    if (!current) {
      this.initializeGame();
      return OK;
    }

    const keepTeams = options.keepTeams ?? true;
    const keepQueue = options.keepQueue ?? true;
    const team = (existing: Team, fallback: Team): Team =>
      keepTeams ? { ...existing, totalScore: 0 } : { ...fallback };

    this.setHistory([]);
    this.updateState({
      ...current,
      sessionId: this.generateSessionId(),
      phase: GamePhase.SETUP,
      teamA: team(current.teamA, this.DEFAULT_TEAM_A),
      teamB: team(current.teamB, this.DEFAULT_TEAM_B),
      currentRound: null,
      questionQueue: keepQueue ? current.questionQueue : [],
      usedQuestionIds: [],
      roundNumber: 0,
      roundLimit: current.maxRounds,
      tiebreak: false,
      gameWinner: null,
      questionVisible: false,
      lastUpdated: Date.now(),
    });
    return OK;
  }

  /**
   * Sets the number of regular rounds (integer 1–10). Not undoable.
   * Rejected during GAME_OVER, once a tiebreak has started, or when fewer than the
   * rounds already played.
   */
  setMaxRounds(rounds: number): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    if (!Number.isInteger(rounds) || rounds < MIN_ROUNDS || rounds > MAX_ROUNDS) {
      return this.fail(`Rounds must be a whole number from ${MIN_ROUNDS} to ${MAX_ROUNDS}.`);
    }
    if (state.phase === GamePhase.GAME_OVER) {
      return this.fail('The game is over. Start a new game to change the number of rounds.');
    }
    if (state.tiebreak) {
      return this.fail('The number of rounds cannot change during a tiebreak.');
    }
    if (rounds < state.roundNumber) {
      return this.fail(`Round ${state.roundNumber} has already started; rounds cannot be fewer than that.`);
    }

    this.apply({ ...state, maxRounds: rounds, roundLimit: rounds });
    return OK;
  }

  // ── Setup (not undoable) ─────────────────────────────────────────────────

  /**
   * Updates a team's name (1–50 characters after trimming). Legal in every phase.
   * Returns the error without a notification.
   */
  updateTeamName(teamId: TeamId, name: string): ActionResult {
    const currentState = this.gameStateSubject.value;
    if (!currentState) return { ok: false, error: 'Game not initialized' };

    const trimmedName = (name ?? '').trim();
    if (trimmedName.length === 0) {
      return { ok: false, error: 'Team name cannot be empty' };
    }
    if (trimmedName.length > 50) {
      return { ok: false, error: 'Team name cannot exceed 50 characters' };
    }

    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    this.apply({
      ...currentState,
      [teamKey]: { ...currentState[teamKey], name: trimmedName },
    });
    return OK;
  }

  /**
   * Updates board display settings. Legal in every phase.
   */
  updateBoardSettings(settings: BoardSettings): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) return;
    this.apply({ ...currentState, boardSettings: { ...settings } });
  }

  /**
   * Updates a team's buzzer key. The key must be a single printable, non-space
   * character and differ from the other team's key; it is stored lower-case.
   * If buzzers are armed they immediately switch to the new keys.
   *
   * @returns KeyConflictResult — `hasConflict: true` with a message when rejected
   */
  updateBuzzerKey(teamId: TeamId, key: string): KeyConflictResult {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      return { hasConflict: true, conflictingKey: key, message: 'Game not initialized' };
    }

    const validity = validateBuzzerKey(key);
    if (validity.hasConflict) {
      return validity;
    }

    const normalizedKey = normalizeBuzzerKey(key);
    const conflictResult = detectKeyConflict(
      teamId === 'A' ? normalizedKey : currentState.teamA.buzzerKey,
      teamId === 'B' ? normalizedKey : currentState.teamB.buzzerKey
    );
    if (conflictResult.hasConflict) {
      return conflictResult;
    }

    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    const updatedState: GameState = {
      ...currentState,
      [teamKey]: { ...currentState[teamKey], buzzerKey: normalizedKey },
    };

    if (this.buzzerService.isActive) {
      this.buzzerService.updateKeys(updatedState.teamA.buzzerKey, updatedState.teamB.buzzerKey);
    }
    this.apply(updatedState);

    return { hasConflict: false, conflictingKey: null, message: null };
  }

  /**
   * Gets the current game state snapshot
   */
  getCurrentState(): GameState | null {
    return this.gameStateSubject.value;
  }

  /** Current undo history (oldest first). Used for persistence. */
  getHistory(): HistoryEntry[] {
    return this.historySignal();
  }

  /**
   * Gets the current session ID
   */
  getSessionId(): string | null {
    return this.gameStateSubject.value?.sessionId ?? null;
  }

  // ── Questions and queue ──────────────────────────────────────────────────

  /**
   * Loads a question as the next round. The question starts HIDDEN on the board.
   *
   * Legal in SETUP, BETWEEN_ROUNDS and ROUND_ENDED (which it leaves). If the
   * question is in the queue it is removed from it. When every round has already
   * been played the game is finished instead (GAME_OVER) and `ok` is false.
   */
  loadQuestion(questionId: string): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    if (state.phase === GamePhase.GAME_OVER) {
      return this.fail('The game is over. Start a new game (Setup) or a tiebreak to play another question.');
    }
    if (state.currentRound && state.phase !== GamePhase.ROUND_ENDED) {
      return this.fail('Finish or discard the current round before loading another question.');
    }

    const question = this.questionService.getQuestionById(questionId);
    if (!question) {
      return this.fail('That question is no longer in the library.', 'error');
    }

    if (state.roundNumber >= state.roundLimit) {
      this.finishGame();
      const message = `All ${state.roundLimit} rounds have been played — the game is finished.`;
      this.notifications.info(message);
      return { ok: false, error: message };
    }

    const roundNumber = state.roundNumber + 1;
    const fromQueue = state.questionQueue.includes(questionId);
    const answerStates: AnswerState[] = question.answers.map((answer) => ({
      answerId: answer.id,
      revealed: false,
      revealedAt: null,
    }));

    const newRound: Round = {
      question,
      phase: RoundPhase.SETUP,
      answerStates,
      faceOff: null,
      buzzersOpen: false,
      decision: null,
      playingTeam: null,
      strikeCount: 0,
      faceOffMisses: 0,
      stealTeam: null,
      roundPoints: 0,
      multiplier: state.tiebreak ? 1 : Math.min(roundNumber, MAX_MULTIPLIER),
      isTiebreak: state.tiebreak,
      fromQueue,
      roundResult: null,
    };

    this.commit(`Load question: ${this.shorten(question.questionText)}`, {
      ...state,
      phase: GamePhase.QUESTION_LOADED,
      currentRound: newRound,
      roundNumber,
      questionQueue: fromQueue
        ? state.questionQueue.filter((id) => id !== questionId)
        : state.questionQueue,
      questionVisible: false,
    });
    return OK;
  }

  /**
   * Loads the first question in the queue (same rules as `loadQuestion`).
   */
  loadNextFromQueue(): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    if (state.questionQueue.length === 0) {
      return this.fail('The queue is empty. Add questions on the Questions tab.');
    }
    return this.loadQuestion(state.questionQueue[0]);
  }

  /**
   * Abandons the loaded, not-yet-scored question WITHOUT consuming the round:
   * the round number (and therefore the multiplier) goes back by one. A question
   * that came from the queue returns to the front of the queue.
   *
   * Legal in QUESTION_LOADED, FACE_OFF, DECISION, PLAYING and STEAL.
   */
  discardQuestion(): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('There is no question to discard.');
    if (state.phase === GamePhase.ROUND_ENDED) {
      return this.fail('This round is already scored. Use Undo to reopen it, or continue to the next round.');
    }

    const roundNumber = Math.max(0, state.roundNumber - 1);
    const questionId = round.question.id;
    this.commit(`Discard question: ${this.shorten(round.question.questionText)}`, {
      ...state,
      phase: roundNumber === 0 ? GamePhase.SETUP : GamePhase.BETWEEN_ROUNDS,
      currentRound: null,
      roundNumber,
      questionQueue:
        round.fromQueue && !state.questionQueue.includes(questionId)
          ? [questionId, ...state.questionQueue]
          : state.questionQueue,
      questionVisible: false,
    });
    return OK;
  }

  /**
   * Adds a question to the end of the queue. Not undoable. Legal in every phase.
   */
  addToQueue(questionId: string): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    if (state.questionQueue.includes(questionId)) {
      return this.fail('That question is already in the queue.', 'info');
    }
    if (state.currentRound?.question.id === questionId && state.phase !== GamePhase.ROUND_ENDED) {
      return this.fail('That question is the one currently loaded.', 'info');
    }

    this.apply({ ...state, questionQueue: [...state.questionQueue, questionId] });
    return OK;
  }

  /**
   * Removes a question from the queue. Not undoable. Legal in every phase.
   */
  removeFromQueue(questionId: string): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    if (!state.questionQueue.includes(questionId)) {
      return this.fail('That question is not in the queue.', 'info');
    }

    this.apply({
      ...state,
      questionQueue: state.questionQueue.filter((id) => id !== questionId),
    });
    return OK;
  }

  /**
   * Moves a queued question to `newIndex` (0-based, clamped to the queue). Not
   * undoable. Legal in every phase.
   */
  moveInQueue(questionId: string, newIndex: number): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    const fromIndex = state.questionQueue.indexOf(questionId);
    if (fromIndex === -1) {
      return this.fail('That question is not in the queue.', 'info');
    }
    if (!Number.isInteger(newIndex)) {
      return this.fail('The queue position must be a whole number.');
    }

    const toIndex = Math.max(0, Math.min(state.questionQueue.length - 1, newIndex));
    if (toIndex === fromIndex) return OK;

    const questionQueue = [...state.questionQueue];
    questionQueue.splice(fromIndex, 1);
    questionQueue.splice(toIndex, 0, questionId);
    this.apply({ ...state, questionQueue });
    return OK;
  }

  /**
   * Shows or hides the question text on the board (toggles when `visible` is
   * omitted). Requires a loaded round. Not undoable.
   */
  toggleQuestionVisibility(visible?: boolean): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');
    if (!state.currentRound) return this.fail('Load a question first.');

    this.apply({ ...state, questionVisible: visible ?? !state.questionVisible });
    return OK;
  }

  /** Shows the question on the board without opening the buzzers. */
  showQuestion(): ActionResult {
    return this.toggleQuestionVisibility(true);
  }

  /** Hides the question on the board. */
  hideQuestion(): ActionResult {
    return this.toggleQuestionVisibility(false);
  }

  // ── Face-off ─────────────────────────────────────────────────────────────

  /**
   * "Open buzzers": enters FACE_OFF, shows the question and arms the keyboard
   * buzzers with the team keys.
   *
   * Legal in QUESTION_LOADED, and in FACE_OFF with no winner while the buzzers are
   * not armed (after an undo or a host reload). Sets `round.buzzersOpen`.
   */
  startFaceOff(): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question before opening the buzzers.');

    const reopening = state.phase === GamePhase.FACE_OFF && !round.faceOff;
    if (state.phase !== GamePhase.QUESTION_LOADED && !reopening) {
      return this.fail('Buzzers can only be opened before the face-off has a winner.', 'info');
    }
    if (reopening && this.buzzerService.isActive) {
      return { ok: false, error: 'Buzzers are already open.' };
    }

    // Arm first: updateState() copies the armed flag into `round.buzzersOpen`.
    this.armBuzzers();
    if (!reopening) {
      this.commit('Open buzzers', {
        ...state,
        phase: GamePhase.FACE_OFF,
        currentRound: { ...round, phase: RoundPhase.FACE_OFF },
        questionVisible: true,
      });
    } else {
      this.apply({ ...state, questionVisible: true });
    }
    return OK;
  }

  /**
   * Records a keyboard buzz. Called by the root buzzer subscription; ignored
   * (silently) unless the phase is FACE_OFF with no winner yet.
   */
  recordFaceOffWinner(winner: TeamId, timestamp: number, keyPressed: string): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round || state.phase !== GamePhase.FACE_OFF || round.faceOff) {
      return { ok: false, error: 'No face-off is waiting for a buzz.' };
    }

    this.commit(`Buzz: ${this.teamName(state, winner)}`, {
      ...state,
      phase: GamePhase.DECISION,
      currentRound: {
        ...round,
        phase: RoundPhase.DECISION,
        faceOff: { winner, timestamp, keyPressed },
      },
    });
    return OK;
  }

  /**
   * "Give control to team X" without a key press: makes `teamId` the face-off
   * winner and moves to DECISION.
   *
   * Legal in QUESTION_LOADED, FACE_OFF and DECISION (where it changes the winner).
   * After Play/Pass use `switchPlayingTeam()` instead.
   */
  setFaceOffWinner(teamId: TeamId): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    const legal =
      state.phase === GamePhase.QUESTION_LOADED ||
      state.phase === GamePhase.FACE_OFF ||
      state.phase === GamePhase.DECISION;
    if (!legal) {
      return this.fail('Control can only be given before Play/Pass. Use "Switch playing team" instead.');
    }
    if (state.phase === GamePhase.DECISION && round.faceOff?.winner === teamId) {
      return { ok: false, error: 'That team already has control.' };
    }

    this.commit(`Give control: ${this.teamName(state, teamId)}`, {
      ...state,
      phase: GamePhase.DECISION,
      currentRound: {
        ...round,
        phase: RoundPhase.DECISION,
        faceOff: { winner: teamId, timestamp: Date.now(), keyPressed: 'manual' },
      },
      questionVisible: true,
    });
    return OK;
  }

  /**
   * Clears the face-off winner and re-opens the buzzers. A key that is still held
   * down must be released before it can buzz again.
   *
   * Legal in FACE_OFF and DECISION.
   */
  resetBuzzers(): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    if (state.phase !== GamePhase.FACE_OFF && state.phase !== GamePhase.DECISION) {
      return this.fail('Buzzers can only be reset during the face-off.', 'info');
    }

    // Arm first: updateState() copies the armed flag into `round.buzzersOpen`.
    this.armBuzzers();
    if (round.faceOff || state.phase !== GamePhase.FACE_OFF) {
      this.commit('Reset buzzers', {
        ...state,
        phase: GamePhase.FACE_OFF,
        currentRound: { ...round, phase: RoundPhase.FACE_OFF, faceOff: null },
      });
    } else {
      this.apply(state);
    }
    return OK;
  }

  /**
   * Marks a wrong answer during the face-off (`round.faceOffMisses` + 1). It is a
   * separate counter the board can flash an X for and does NOT count toward the
   * three strikes.
   *
   * Legal in FACE_OFF and DECISION. A second call within `strikeDebounceMs` is
   * ignored silently (its own timer, independent of real strikes).
   */
  addFaceOffMiss(): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    if (state.phase !== GamePhase.FACE_OFF && state.phase !== GamePhase.DECISION) {
      return this.fail('A face-off miss can only be marked during the face-off.');
    }
    const now = Date.now();
    if (now - this.lastFaceOffMissAt < this.strikeDebounceMs) {
      return { ok: false, error: 'Ignored a repeated face-off miss.' };
    }
    this.lastFaceOffMissAt = now;

    this.commit('Face-off miss', {
      ...state,
      currentRound: { ...round, faceOffMisses: round.faceOffMisses + 1 },
    });
    return OK;
  }

  /**
   * Records Play or Pass for the face-off winner and starts the round.
   * The question stays as it is on the board (it is NOT hidden).
   *
   * Legal in DECISION only.
   */
  recordDecision(decision: 'PLAY' | 'PASS'): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    if (state.phase !== GamePhase.DECISION || !round.faceOff) {
      return this.fail('Play/Pass can only be chosen right after the face-off.', 'info');
    }

    const winner = round.faceOff.winner;
    const playingTeam = decision === 'PLAY' ? winner : other(winner);
    this.commit(`${decision === 'PLAY' ? 'Play' : 'Pass'}: ${this.teamName(state, playingTeam)} plays`, {
      ...state,
      phase: GamePhase.PLAYING,
      currentRound: { ...round, phase: RoundPhase.PLAYING, decision, playingTeam },
    });
    return OK;
  }

  /**
   * Hands the round to the other team.
   *  - DECISION: the other team becomes the face-off winner.
   *  - PLAYING:  the other team becomes the playing team (decision flips PLAY↔PASS).
   *  - STEAL:    playing and stealing teams swap; strikes are kept.
   * Not legal once the round is scored (use Undo).
   */
  switchPlayingTeam(): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    if (state.phase === GamePhase.DECISION && round.faceOff) {
      return this.setFaceOffWinner(other(round.faceOff.winner));
    }

    if (
      (state.phase !== GamePhase.PLAYING && state.phase !== GamePhase.STEAL) ||
      !round.playingTeam
    ) {
      return this.fail('The playing team can only be switched between the face-off and scoring.');
    }

    const playingTeam = other(round.playingTeam);
    this.commit(`Switch playing team: ${this.teamName(state, playingTeam)} plays`, {
      ...state,
      currentRound: {
        ...round,
        playingTeam,
        decision: round.decision === 'PLAY' ? 'PASS' : round.decision === 'PASS' ? 'PLAY' : null,
        stealTeam: round.stealTeam ? other(round.stealTeam) : null,
      },
    });
    return OK;
  }

  // ── Answers and strikes ──────────────────────────────────────────────────

  /**
   * Reveals an answer.
   *  - DECISION / PLAYING: scoring — its points join the round bank.
   *  - ROUND_ENDED:        NON-scoring — only shows the tile.
   * Not legal in STEAL (use `resolveStealWithAnswer`) or before the face-off has a winner.
   */
  revealAnswer(answerId: string): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    const scoring = state.phase === GamePhase.DECISION || state.phase === GamePhase.PLAYING;
    if (!scoring && state.phase !== GamePhase.ROUND_ENDED) {
      return this.fail(
        state.phase === GamePhase.STEAL
          ? 'During a steal, resolve the steal with the answer instead of revealing it.'
          : 'Answers can only be revealed after the face-off has a winner.'
      );
    }

    const answer = round.question.answers.find((candidate) => candidate.id === answerId);
    const answerState = round.answerStates.find((candidate) => candidate.answerId === answerId);
    if (!answer || !answerState) return this.fail('That answer is not part of this question.', 'error');
    if (answerState.revealed) return this.fail('That answer is already revealed.', 'info');

    this.commit(`Reveal: ${answer.text}`, {
      ...state,
      currentRound: {
        ...round,
        answerStates: this.withRevealed(round.answerStates, [answerId], true),
        roundPoints: round.roundPoints + (scoring ? answer.points : 0),
      },
    });
    return OK;
  }

  /**
   * Reveals every remaining answer without scoring. Legal in ROUND_ENDED only.
   */
  revealAllAnswers(): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    if (state.phase !== GamePhase.ROUND_ENDED) {
      return this.fail('The remaining answers can be shown once the round has been scored.');
    }
    const hidden = round.answerStates.filter((answer) => !answer.revealed).map((a) => a.answerId);
    if (hidden.length === 0) return this.fail('All answers are already revealed.', 'info');

    this.commit('Reveal all answers', {
      ...state,
      currentRound: {
        ...round,
        answerStates: this.withRevealed(round.answerStates, hidden, true),
      },
    });
    return OK;
  }

  /**
   * Un-reveals an answer. While the round is live its points are subtracted from
   * the round bank; in ROUND_ENDED the tile is only hidden (scores never change).
   *
   * Legal in every phase that has a round.
   */
  hideAnswer(answerId: string): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    const answer = round.question.answers.find((candidate) => candidate.id === answerId);
    const answerState = round.answerStates.find((candidate) => candidate.answerId === answerId);
    if (!answer || !answerState) return this.fail('That answer is not part of this question.', 'error');
    if (!answerState.revealed) return this.fail('That answer is not revealed.', 'info');

    const scored = state.phase === GamePhase.ROUND_ENDED;
    this.commit(`Hide: ${answer.text}`, {
      ...state,
      currentRound: {
        ...round,
        answerStates: this.withRevealed(round.answerStates, [answerId], false),
        roundPoints: scored ? round.roundPoints : Math.max(0, round.roundPoints - answer.points),
      },
    });
    return OK;
  }

  /**
   * Adds a strike.
   *  - PLAYING: a real strike; the third moves to STEAL. Rejected once every answer
   *    is revealed.
   *  - FACE_OFF / DECISION: delegates to `addFaceOffMiss()` (does not count).
   * A second call within `strikeDebounceMs` (400 ms) is ignored silently.
   */
  addStrike(): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    if (state.phase === GamePhase.FACE_OFF || state.phase === GamePhase.DECISION) {
      return this.addFaceOffMiss();
    }
    if (state.phase !== GamePhase.PLAYING || !round.playingTeam) {
      return this.fail(
        state.phase === GamePhase.STEAL
          ? 'Three strikes already — resolve the steal.'
          : 'Strikes can only be added while a team is playing.',
        'info'
      );
    }
    if (round.strikeCount >= 3) {
      return this.fail('Maximum strikes (3) already reached.', 'info');
    }
    if (round.answerStates.every((answer) => answer.revealed)) {
      return this.fail('Every answer is revealed — award the round instead.');
    }
    if (this.isDebouncedStrike()) {
      return { ok: false, error: 'Ignored a repeated strike.' };
    }

    const strikeCount = round.strikeCount + 1;
    const stealTeam = strikeCount === 3 ? other(round.playingTeam) : null;
    this.commit(`Strike ${strikeCount}`, {
      ...state,
      phase: stealTeam ? GamePhase.STEAL : state.phase,
      currentRound: {
        ...round,
        strikeCount,
        phase: stealTeam ? RoundPhase.STEAL : round.phase,
        stealTeam,
      },
    });
    return OK;
  }

  /**
   * Removes the most recent strike.
   *  - PLAYING with 1–2 strikes: one fewer.
   *  - STEAL (3 strikes): back to PLAYING with 2 and no steal.
   */
  removeStrike(): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('Load a question first.');

    const live = state.phase === GamePhase.PLAYING || state.phase === GamePhase.STEAL;
    if (!live) return this.fail('Strikes can only be removed while the round is being played.');
    if (round.strikeCount === 0) return this.fail('There are no strikes to remove.', 'info');

    this.lastStrikeAt = 0;
    this.commit(`Remove strike ${round.strikeCount}`, {
      ...state,
      phase: GamePhase.PLAYING,
      currentRound: {
        ...round,
        strikeCount: round.strikeCount - 1,
        phase: RoundPhase.PLAYING,
        stealTeam: null,
      },
    });
    return OK;
  }

  // ── Scoring ──────────────────────────────────────────────────────────────

  /**
   * Awards the round bank (× multiplier) and moves to ROUND_ENDED, keeping the
   * round on screen with `roundResult` set.
   *  - PLAYING: only the playing team may be awarded (`teamId` may be omitted).
   *  - STEAL:   `teamId` = stealing team (stolen) or playing team (defended).
   */
  awardPoints(teamId?: TeamId): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('There is no round to score.', 'info');

    if (state.phase === GamePhase.ROUND_ENDED) {
      return this.fail('This round has already been scored.', 'info');
    }
    if (
      (state.phase !== GamePhase.PLAYING && state.phase !== GamePhase.STEAL) ||
      !round.playingTeam
    ) {
      return this.fail('Round points can only be awarded during play or a steal.');
    }

    const recipient = teamId ?? round.playingTeam;
    if (state.phase === GamePhase.PLAYING && recipient !== round.playingTeam) {
      return this.fail('Round points go to the team playing the round. Use "Switch playing team" first.');
    }

    const viaSteal: RoundResult['viaSteal'] =
      state.phase !== GamePhase.STEAL
        ? null
        : recipient === round.stealTeam
          ? 'stolen'
          : 'defended';

    this.commit(
      `Award ${round.roundPoints * round.multiplier} to ${this.teamName(state, recipient)}`,
      this.scored(state, round, recipient, viaSteal)
    );
    return OK;
  }

  /**
   * Resolves the steal without naming an answer: `true` awards the stealing team,
   * `false` the playing team. Legal in STEAL only.
   */
  resolveSteal(success: boolean): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('There is no round to score.', 'info');

    if (state.phase === GamePhase.ROUND_ENDED) {
      return this.fail('This round has already been scored.', 'info');
    }
    if (state.phase !== GamePhase.STEAL || !round.stealTeam || !round.playingTeam) {
      return this.fail('No steal opportunity is active.', 'info');
    }

    const recipient = success ? round.stealTeam : round.playingTeam;
    this.commit(
      `${success ? 'Steal' : 'Missed steal'}: ${round.roundPoints * round.multiplier} to ${this.teamName(state, recipient)}`,
      this.scored(state, round, recipient, success ? 'stolen' : 'defended')
    );
    return OK;
  }

  /**
   * Successful steal with the answer that was given: reveals it, adds its points to
   * the bank and awards the whole bank to the stealing team. Legal in STEAL only.
   */
  resolveStealWithAnswer(answerId: string): ActionResult {
    const state = this.gameStateSubject.value;
    const round = state?.currentRound;
    if (!state || !round) return this.fail('There is no round to score.', 'info');

    if (state.phase === GamePhase.ROUND_ENDED) {
      return this.fail('This round has already been scored.', 'info');
    }
    if (state.phase !== GamePhase.STEAL || !round.stealTeam) {
      return this.fail('No steal opportunity is active.', 'info');
    }

    const answer = round.question.answers.find((candidate) => candidate.id === answerId);
    const answerState = round.answerStates.find((candidate) => candidate.answerId === answerId);
    if (!answer || !answerState) return this.fail('That answer is not part of this question.', 'error');
    if (answerState.revealed) return this.fail('That answer is already on the board.', 'info');

    const stolenRound: Round = {
      ...round,
      answerStates: this.withRevealed(round.answerStates, [answerId], true),
      roundPoints: round.roundPoints + answer.points,
    };
    this.commit(
      `Steal with "${answer.text}": ${stolenRound.roundPoints * round.multiplier} to ${this.teamName(state, round.stealTeam)}`,
      this.scored(state, stolenRound, round.stealTeam, 'stolen')
    );
    return OK;
  }

  /**
   * Leaves ROUND_ENDED: clears the round from the board (BETWEEN_ROUNDS). After the
   * final round this finishes the game instead (GAME_OVER).
   */
  clearRound(): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state || !state.currentRound || state.phase !== GamePhase.ROUND_ENDED) {
      return this.fail('There is no finished round to clear.', 'info');
    }
    if (state.roundNumber >= state.roundLimit) {
      return this.finishGame();
    }

    this.commit('Clear round', {
      ...state,
      phase: GamePhase.BETWEEN_ROUNDS,
      currentRound: null,
      questionVisible: false,
    });
    return OK;
  }

  /**
   * Ends the game after the last scheduled round: GAME_OVER with the leader as
   * winner (DRAW on a tie — see `startTiebreak`).
   *
   * Legal in ROUND_ENDED / BETWEEN_ROUNDS once roundNumber >= roundLimit.
   * To stop earlier use `endGameNow()`.
   */
  finishGame(): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    if (state.phase === GamePhase.GAME_OVER) {
      return this.fail('The game is already over.', 'info');
    }
    const finished =
      state.roundNumber >= state.roundLimit &&
      (state.phase === GamePhase.ROUND_ENDED || state.phase === GamePhase.BETWEEN_ROUNDS);
    if (!finished) {
      return this.fail('There are rounds left to play. Use "End game now" to stop early.');
    }

    this.commit('Finish game', this.gameOver(state));
    return OK;
  }

  /**
   * Ends the game immediately with the current leader (DRAW on a tie). A round
   * that has not been scored is abandoned without points. Legal in every phase
   * except GAME_OVER.
   */
  endGameNow(): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');
    if (state.phase === GamePhase.GAME_OVER) {
      return this.fail('The game is already over.', 'info');
    }

    this.commit('End game now', this.gameOver(state));
    return OK;
  }

  /**
   * Permits exactly one extra sudden-death round at ×1 (roundLimit = roundNumber + 1)
   * and moves to BETWEEN_ROUNDS so a question can be loaded. Repeatable while the
   * scores stay level.
   *
   * Legal when the scores are tied AND either the phase is GAME_OVER, or the last
   * scheduled round is finished (ROUND_ENDED / BETWEEN_ROUNDS with
   * roundNumber >= roundLimit).
   */
  startTiebreak(): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');
    if (!this.tiebreakAllowed(state)) {
      return this.fail('A tiebreak is only available when the game ends level.');
    }

    this.commit('Start tiebreak', {
      ...state,
      phase: GamePhase.BETWEEN_ROUNDS,
      currentRound: null,
      roundLimit: state.roundNumber + 1,
      tiebreak: true,
      gameWinner: null,
      questionVisible: false,
    });
    return OK;
  }

  /**
   * Manual score override: sets a team's total. Accepts only integers 0–99999;
   * null, NaN, decimals and out-of-range values are rejected. Legal in every phase.
   */
  updateTeamScore(teamId: TeamId, score: number | null | undefined): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > MAX_SCORE) {
      return this.fail(`Enter a whole number from 0 to ${MAX_SCORE} for the score.`);
    }

    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    if (state[teamKey].totalScore === score) {
      return OK;
    }

    this.commit(
      `Set score: ${this.teamName(state, teamId)} = ${score}`,
      this.withScore(state, teamId, score)
    );
    return OK;
  }

  /**
   * Adds `delta` (a non-zero integer, may be negative) to a team's total. The
   * result must stay within 0–99999. Legal in every phase.
   */
  adjustScore(teamId: TeamId, delta: number): ActionResult {
    const state = this.gameStateSubject.value;
    if (!state) return this.fail('Game not initialized');

    if (typeof delta !== 'number' || !Number.isInteger(delta) || delta === 0) {
      return this.fail('Score adjustments must be whole numbers.');
    }

    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    const score = state[teamKey].totalScore + delta;
    if (score < 0 || score > MAX_SCORE) {
      return this.fail(`The score must stay between 0 and ${MAX_SCORE}.`);
    }

    this.commit(
      `Adjust score: ${this.teamName(state, teamId)} ${delta > 0 ? '+' : '−'}${Math.abs(delta)}`,
      this.withScore(state, teamId, score)
    );
    return OK;
  }

  // ── Undo ─────────────────────────────────────────────────────────────────

  /**
   * Reverts the most recent gameplay action (up to 50 steps): phase, round, strikes,
   * revealed answers, scores, round number, used questions and the queue change the
   * action made. Team names, buzzer keys, board settings, the rounds setting and
   * queue edits made since are kept. Buzzers are left disarmed — after undoing
   * into a FACE_OFF the host re-opens them.
   */
  undo(): ActionResult {
    const current = this.gameStateSubject.value;
    const history = this.historySignal();
    const entry = history.at(-1);
    if (!current || !entry) return this.fail('Nothing to undo.', 'info');

    const snapshot = entry.state;
    const sameQuestion =
      !!snapshot.currentRound &&
      snapshot.currentRound.question.id === current.currentRound?.question.id;

    this.buzzerService.deactivateBuzzers();
    this.lastStrikeAt = 0;
    this.setHistory(history.slice(0, -1));
    this.updateState({
      ...snapshot,
      sessionId: current.sessionId,
      teamA: { ...current.teamA, totalScore: snapshot.teamA.totalScore },
      teamB: { ...current.teamB, totalScore: snapshot.teamB.totalScore },
      boardSettings: current.boardSettings,
      maxRounds: current.maxRounds,
      roundLimit: snapshot.tiebreak ? snapshot.roundLimit : current.maxRounds,
      questionQueue: this.undoQueue(current.questionQueue, snapshot.questionQueue, entry.queueAfter),
      questionVisible: sameQuestion ? current.questionVisible : snapshot.questionVisible,
      lastUpdated: Date.now(),
    });
    return OK;
  }

  // ── Internals ────────────────────────────────────────────────────────────

  /** Applies a change WITHOUT an undo step (setup, settings, queue edits). */
  private apply(next: GameState): void {
    this.updateState({ ...next, lastUpdated: Date.now() });
  }

  /** Pushes an undo snapshot of the current state, then applies `next`. */
  private commit(label: string, next: GameState): void {
    const current = this.gameStateSubject.value;
    if (current) {
      this.setHistory(
        [...this.historySignal(), { label, state: current, queueAfter: next.questionQueue }].slice(
          -UNDO_LIMIT
        )
      );
    }
    this.updateState({ ...next, lastUpdated: Date.now() });
  }

  private setHistory(history: HistoryEntry[]): void {
    this.historySignal.set(history);
    this.canUndoSubject.next(history.length > 0);
    this.undoLabelSubject.next(history.at(-1)?.label ?? null);
  }

  /**
   * Updates the internal state and notifies all observers. Buzzers can only stay
   * armed while the phase is FACE_OFF, whatever caused the change.
   */
  private updateState(newState: GameState): void {
    if (newState.phase !== GamePhase.FACE_OFF || newState.currentRound?.faceOff) {
      this.buzzerService.deactivateBuzzers();
    }

    // `round.buzzersOpen` always mirrors the real armed state, so the board and the
    // host bar never announce open buzzers after an undo, a reload or a takeover.
    const buzzersOpen = this.buzzerService.isActive;
    if (newState.currentRound && newState.currentRound.buzzersOpen !== buzzersOpen) {
      newState = { ...newState, currentRound: { ...newState.currentRound, buzzersOpen } };
    }

    this.stateSignal.set(newState);
    this.gameStateSubject.next(newState);
  }

  private fail(message: string, level: 'info' | 'warn' | 'error' = 'warn'): ActionResult {
    this.notifications[level](message);
    return { ok: false, error: message };
  }

  private armBuzzers(): void {
    const state = this.gameStateSubject.value;
    if (!state) return;
    if (!this.buzzerService.activateBuzzers(state.teamA.buzzerKey, state.teamB.buzzerKey)) {
      this.notifications.error(
        'The buzzer keys are not usable. Fix them in Setup, or give control to a team manually.'
      );
    }
  }

  private isDebouncedStrike(): boolean {
    const now = Date.now();
    if (now - this.lastStrikeAt < this.strikeDebounceMs) {
      return true;
    }
    this.lastStrikeAt = now;
    return false;
  }

  private withRevealed(states: AnswerState[], answerIds: string[], revealed: boolean): AnswerState[] {
    const now = Date.now();
    return states.map((answerState) =>
      answerIds.includes(answerState.answerId)
        ? { ...answerState, revealed, revealedAt: revealed ? now : null }
        : answerState
    );
  }

  /** State after `round` is scored for `teamId`. */
  private scored(
    state: GameState,
    round: Round,
    teamId: TeamId,
    viaSteal: RoundResult['viaSteal']
  ): GameState {
    const points = round.roundPoints * round.multiplier;
    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    const questionId = round.question.id;

    return {
      ...state,
      [teamKey]: {
        ...state[teamKey],
        totalScore: Math.min(MAX_SCORE, state[teamKey].totalScore + points),
      },
      phase: GamePhase.ROUND_ENDED,
      currentRound: {
        ...round,
        phase: RoundPhase.ENDED,
        roundResult: {
          teamId,
          basePoints: round.roundPoints,
          multiplier: round.multiplier,
          points,
          viaSteal,
        },
      },
      usedQuestionIds: state.usedQuestionIds.includes(questionId)
        ? state.usedQuestionIds
        : [...state.usedQuestionIds, questionId],
    };
  }

  private withScore(state: GameState, teamId: TeamId, score: number): GameState {
    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    const next: GameState = { ...state, [teamKey]: { ...state[teamKey], totalScore: score } };
    return state.phase === GamePhase.GAME_OVER ? { ...next, gameWinner: this.leader(next) } : next;
  }

  private gameOver(state: GameState): GameState {
    return {
      ...state,
      phase: GamePhase.GAME_OVER,
      currentRound: null,
      gameWinner: this.leader(state),
      questionVisible: false,
    };
  }

  private leader(state: GameState): 'A' | 'B' | 'DRAW' {
    if (state.teamA.totalScore === state.teamB.totalScore) return 'DRAW';
    return state.teamA.totalScore > state.teamB.totalScore ? 'A' : 'B';
  }

  private tiebreakAllowed(state: GameState): boolean {
    if (state.teamA.totalScore !== state.teamB.totalScore) return false;
    if (state.phase === GamePhase.GAME_OVER) return true;
    return (
      state.roundNumber >= state.roundLimit &&
      (state.phase === GamePhase.ROUND_ENDED || state.phase === GamePhase.BETWEEN_ROUNDS)
    );
  }

  /**
   * Queue to restore on undo. If the queue has not been edited since the action,
   * the snapshot's queue is used; otherwise only the action's own queue change is
   * reverted so later host edits survive.
   */
  private undoQueue(current: string[], before: string[], after: string[]): string[] {
    const unchanged =
      current.length === after.length && current.every((id, index) => id === after[index]);
    if (unchanged) {
      return before;
    }

    const removedByAction = before.filter((id) => !after.includes(id));
    const addedByAction = after.filter((id) => !before.includes(id));
    return [
      ...removedByAction.filter((id) => !current.includes(id)),
      ...current.filter((id) => !addedByAction.includes(id)),
    ];
  }

  /** Fills fields added after a game was saved so older saves keep working. */
  private normalize(state: GameState): GameState {
    const maxRounds = Number.isInteger(state.maxRounds) ? state.maxRounds : 3;
    const round = state.currentRound;
    return {
      ...state,
      questionQueue: Array.isArray(state.questionQueue) ? state.questionQueue : [],
      usedQuestionIds: Array.isArray(state.usedQuestionIds) ? state.usedQuestionIds : [],
      maxRounds,
      roundLimit: Number.isInteger(state.roundLimit) ? state.roundLimit : maxRounds,
      tiebreak: state.tiebreak === true,
      boardSettings: { ...this.DEFAULT_BOARD_SETTINGS, ...state.boardSettings },
      currentRound: round
        ? {
            ...round,
            faceOffMisses: round.faceOffMisses ?? 0,
            isTiebreak: round.isTiebreak === true,
            fromQueue: round.fromQueue === true,
            roundResult: round.roundResult ?? null,
          }
        : null,
    };
  }

  private teamName(state: GameState, teamId: TeamId): string {
    return teamId === 'A' ? state.teamA.name : state.teamB.name;
  }

  private shorten(text: string, max = 40): string {
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
