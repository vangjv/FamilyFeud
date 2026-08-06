import { Injectable, signal, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { GameState } from '../models/game-state';
import { Team } from '../models/team';
import { Round } from '../models/round';
import { GamePhase } from '../models/game-phase';
import { RoundPhase } from '../models/round-phase';
import { Question } from '../models/question';
import { AnswerState } from '../models/answer-state';
import { FaceOffResult } from '../models/face-off-result';
import { detectKeyConflict } from '../utils/key-conflict-detector';
import { KeyConflictResult } from '../models/key-conflict-result';
import { SyncService } from './sync.service';
import { SyncEventType } from '../models/sync-event-type';
import { BoardSettings } from '../models/board-settings';

/**
 * Service that manages the complete game state.
 * This is the single source of truth for the Host window.
 * All state mutations should happen through this service.
 */
@Injectable({
  providedIn: 'root',
})
export class GameStateService {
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

  // Main game state observable
  private gameStateSubject = new BehaviorSubject<GameState | null>(null);
  public gameState$: Observable<GameState | null> =
    this.gameStateSubject.asObservable();

  // Convenience observables for specific state slices
  private currentPhaseSubject = new BehaviorSubject<GamePhase>(
    GamePhase.SETUP
  );
  public currentPhase$: Observable<GamePhase> =
    this.currentPhaseSubject.asObservable();

  private teamASubject = new BehaviorSubject<Team>(this.DEFAULT_TEAM_A);
  public teamA$: Observable<Team> = this.teamASubject.asObservable();

  private teamBSubject = new BehaviorSubject<Team>(this.DEFAULT_TEAM_B);
  public teamB$: Observable<Team> = this.teamBSubject.asObservable();

  private currentRoundSubject = new BehaviorSubject<Round | null>(null);
  public currentRound$: Observable<Round | null> =
    this.currentRoundSubject.asObservable();

  private questionQueueSubject = new BehaviorSubject<string[]>([]);
  public questionQueue$: Observable<string[]> =
    this.questionQueueSubject.asObservable();

  // QuestionService is injected to retrieve questions
  private questionService: any = null;

  // SyncService for broadcasting events
  private syncService: SyncService | null = null;

  constructor() {}

  /**
   * Sets the sync service reference (to avoid circular dependencies)
   * @param syncService The SyncService instance
   */
  setSyncService(syncService: SyncService): void {
    this.syncService = syncService;
  }

  /**
   * Sets the question service reference (circular dependency workaround)
   * @param questionService The QuestionService instance
   */
  setQuestionService(questionService: any): void {
    this.questionService = questionService;
  }

  /**
   * Initializes a new game session with default teams and empty state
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
      roundNumber: 0,
      maxRounds: 3,
      gameWinner: null,
      boardSettings: {
        highContrastMode: false,
        largeTextMode: false,
        showConnectionStatus: true
      },
      questionVisible: true,
      lastUpdated: Date.now(),
    };

    this.updateState(initialState);
    return sessionId;
  }

  /**
   * Updates a team's name
   * @param teamId The team to update ('A' or 'B')
   * @param name The new team name
   */
  updateTeamName(teamId: 'A' | 'B', name: string): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    // Validate name
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      throw new Error('Team name cannot be empty');
    }
    if (trimmedName.length > 50) {
      throw new Error('Team name cannot exceed 50 characters');
    }

    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    const updatedTeam: Team = {
      ...currentState[teamKey],
      name: trimmedName,
    };

    const updatedState: GameState = {
      ...currentState,
      [teamKey]: updatedTeam,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);
  }

  /**
   * Updates board display settings
   * @param settings New board settings
   */
  updateBoardSettings(settings: BoardSettings): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) return;

    const updatedState: GameState = {
      ...currentState,
      boardSettings: settings,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    if (this.syncService) {
      this.syncService.sendEvent(SyncEventType.BOARD_SETTINGS_UPDATE, settings);
    }
  }

  /**
   * Updates a team's buzzer key with conflict detection
   * @param teamId The team to update ('A' or 'B')
   * @param key The new buzzer key
   * @returns KeyConflictResult indicating if there are any conflicts
   */
  updateBuzzerKey(teamId: 'A' | 'B', key: string): KeyConflictResult {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    const otherTeamKey = teamId === 'A' ? 'teamB' : 'teamA';

    // Check for conflicts with the other team's key
    const conflictResult = detectKeyConflict(
      teamId === 'A' ? key : currentState.teamA.buzzerKey,
      teamId === 'B' ? key : currentState.teamB.buzzerKey
    );

    if (conflictResult.hasConflict) {
      return conflictResult;
    }

    // Update the key
    const updatedTeam: Team = {
      ...currentState[teamKey],
      buzzerKey: key,
    };

    const updatedState: GameState = {
      ...currentState,
      [teamKey]: updatedTeam,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    return {
      hasConflict: false,
      conflictingKey: null,
      message: null,
    };
  }

  /**
   * Gets the current game state snapshot
   * @returns The current GameState or null if not initialized
   */
  getCurrentState(): GameState | null {
    return this.gameStateSubject.value;
  }

  /**
   * Gets the current session ID
   * @returns The session ID or null if game not initialized
   */
  getSessionId(): string | null {
    const state = this.gameStateSubject.value;
    return state ? state.sessionId : null;
  }

  /**
   * Updates the internal state and notifies all observers
   * @param newState The new game state
   */
  private updateState(newState: GameState): void {
    this.gameStateSubject.next(newState);
    this.currentPhaseSubject.next(newState.phase);
    this.teamASubject.next(newState.teamA);
    this.teamBSubject.next(newState.teamB);
    this.currentRoundSubject.next(newState.currentRound);
    this.questionQueueSubject.next(newState.questionQueue);
  }

  /**
   * Loads a question and creates a new round with hidden answers
   * @param questionId The ID of the question to load
   */
  loadQuestion(questionId: string): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (!this.questionService) {
      throw new Error('QuestionService not set');
    }

    if (currentState.phase === GamePhase.GAME_OVER) {
      throw new Error('The game is over. Start a new game before loading another question.');
    }

    if (currentState.currentRound) {
      throw new Error('Finish the current round before loading another question.');
    }

    const roundNumber = currentState.roundNumber + 1;
    if (roundNumber > currentState.maxRounds) {
      throw new Error('All scheduled rounds have already been played.');
    }

    const question = this.questionService.getQuestionById(questionId);
    if (!question) {
      throw new Error(`Question with ID ${questionId} not found`);
    }

    // Create answer states (all hidden initially)
    const answerStates: AnswerState[] = question.answers.map((answer: any) => ({
      answerId: answer.id,
      revealed: false,
    }));

    // Create new round
    const newRound: Round = {
      question,
      phase: RoundPhase.SETUP,
      answerStates,
      faceOff: null,
      decision: null,
      playingTeam: null,
      strikeCount: 0,
      stealTeam: null,
      roundPoints: 0,
      multiplier: roundNumber,
    };

    const updatedState: GameState = {
      ...currentState,
      phase: GamePhase.QUESTION_LOADED,
      currentRound: newRound,
      roundNumber,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    // Send sync event
    if (this.syncService) {
      this.syncService.sendEvent(SyncEventType.QUESTION_LOADED, {
        question: newRound.question,
      });
    }
  }

  /**
   * Starts the face-off phase for the current round
   */
  startFaceOff(): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (!currentState.currentRound) {
      throw new Error('No question loaded');
    }

    const updatedRound: Round = {
      ...currentState.currentRound,
      phase: RoundPhase.FACE_OFF,
    };

    const updatedState: GameState = {
      ...currentState,
      phase: GamePhase.FACE_OFF,
      currentRound: updatedRound,
      questionVisible: true, // Auto-show question when starting face-off
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);
  }

  /**
   * Records the face-off winner and transitions to decision phase
   * @param winner The team that won the face-off
   * @param timestamp Unix timestamp of the buzzer press
   * @param keyPressed The key that was pressed
   */
  recordFaceOffWinner(winner: 'A' | 'B', timestamp: number, keyPressed: string): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (!currentState.currentRound) {
      throw new Error('No question loaded');
    }

    // The buzzer service locks after the first keypress, but preserve the
    // first winner at the source of truth as well in case an input event is
    // delivered more than once.
    if (currentState.phase !== GamePhase.FACE_OFF || currentState.currentRound.faceOff) {
      return;
    }

    const faceOffResult: FaceOffResult = {
      winner,
      timestamp,
      keyPressed,
    };

    const updatedRound: Round = {
      ...currentState.currentRound,
      phase: RoundPhase.DECISION,
      faceOff: faceOffResult,
    };

    const updatedState: GameState = {
      ...currentState,
      phase: GamePhase.DECISION,
      currentRound: updatedRound,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    // Send sync event
    if (this.syncService) {
      this.syncService.sendEvent(SyncEventType.FACE_OFF_WINNER, {
        faceOffResult,
      });
    }
  }

  /**
   * Resets the face-off to allow a retry
   */
  resetBuzzers(): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (!currentState.currentRound) {
      throw new Error('No question loaded');
    }

    const updatedRound: Round = {
      ...currentState.currentRound,
      phase: RoundPhase.FACE_OFF,
      faceOff: null,
    };

    const updatedState: GameState = {
      ...currentState,
      phase: GamePhase.FACE_OFF,
      currentRound: updatedRound,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);
  }

  /**
   * Records the team's decision (Play or Pass) and sets the playing team
   * @param decision The decision made by the winning team
   */
  recordDecision(decision: 'PLAY' | 'PASS'): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (!currentState.currentRound) {
      throw new Error('No question loaded');
    }

    if (!currentState.currentRound.faceOff) {
      throw new Error('Face-off not completed');
    }

    const winner = currentState.currentRound.faceOff.winner;
    const playingTeam = decision === 'PLAY' ? winner : (winner === 'A' ? 'B' : 'A');

    const updatedRound: Round = {
      ...currentState.currentRound,
      phase: RoundPhase.PLAYING,
      decision,
      playingTeam,
    };

    const updatedState: GameState = {
      ...currentState,
      phase: GamePhase.PLAYING,
      currentRound: updatedRound,
      questionVisible: false,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    // Send sync event
    if (this.syncService) {
      this.syncService.sendEvent(SyncEventType.DECISION_MADE, {
        decision,
        playingTeam,
      });
    }
  }

  /**
   * Reveals an answer and adds its points to the round total
   * @param answerId The ID of the answer to reveal
   */
  revealAnswer(answerId: string): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (!currentState.currentRound) {
      throw new Error('No question loaded');
    }

    if (
      currentState.phase !== GamePhase.DECISION &&
      currentState.phase !== GamePhase.PLAYING
    ) {
      throw new Error('Answers can only be revealed after the face-off has a winner');
    }

    // Find the answer state
    const answerStateIndex = currentState.currentRound.answerStates.findIndex(
      (state) => state.answerId === answerId
    );

    if (answerStateIndex === -1) {
      throw new Error(`Answer with ID ${answerId} not found`);
    }

    // Check if already revealed
    if (currentState.currentRound.answerStates[answerStateIndex].revealed) {
      throw new Error('Answer is already revealed');
    }

    // Find the answer to get its points
    const answer = currentState.currentRound.question.answers.find(
      (a) => a.id === answerId
    );

    if (!answer) {
      throw new Error(`Answer with ID ${answerId} not found in question`);
    }

    // Update answer state to revealed
    const updatedAnswerStates = [...currentState.currentRound.answerStates];
    updatedAnswerStates[answerStateIndex] = {
      ...updatedAnswerStates[answerStateIndex],
      revealed: true,
    };

    // Add points to round total
    const updatedRound: Round = {
      ...currentState.currentRound,
      answerStates: updatedAnswerStates,
      roundPoints: currentState.currentRound.roundPoints + answer.points,
    };

    const updatedState: GameState = {
      ...currentState,
      currentRound: updatedRound,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    // Send sync event
    if (this.syncService) {
      this.syncService.sendEvent(SyncEventType.ANSWER_REVEALED, {
        answerId,
        answerText: answer.text,
        points: answer.points,
        roundPoints: updatedRound.roundPoints,
      });
    }
  }

  /**
   * Adds a strike to the current round (max 3)
   */
  addStrike(): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (!currentState.currentRound) {
      throw new Error('No question loaded');
    }

    if (
      currentState.phase !== GamePhase.PLAYING ||
      !currentState.currentRound.playingTeam
    ) {
      throw new Error('Strikes can only be added while a team is playing');
    }

    if (currentState.currentRound.strikeCount >= 3) {
      throw new Error('Maximum strikes (3) already reached');
    }

    const nextStrikeCount = currentState.currentRound.strikeCount + 1;
    const stealTeam = nextStrikeCount === 3 && currentState.currentRound.playingTeam
      ? currentState.currentRound.playingTeam === 'A' ? 'B' : 'A'
      : null;
    const updatedRound: Round = {
      ...currentState.currentRound,
      strikeCount: nextStrikeCount,
      phase: stealTeam ? RoundPhase.STEAL : currentState.currentRound.phase,
      stealTeam,
    };

    const updatedState: GameState = {
      ...currentState,
      phase: stealTeam ? GamePhase.STEAL : currentState.phase,
      currentRound: updatedRound,
      questionVisible: stealTeam ? false : currentState.questionVisible,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    // Send sync event
    if (this.syncService) {
      this.syncService.sendEvent(SyncEventType.STRIKE_ADDED, {
        strikeCount: updatedRound.strikeCount,
      });
    }
  }

  /**
   * Awards the round points to a team and ends the round
   * @param teamId The team to award points to ('A' or 'B')
   */
  awardPoints(teamId: 'A' | 'B'): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (!currentState.currentRound) {
      throw new Error('No question loaded');
    }

    if (currentState.phase !== GamePhase.PLAYING && currentState.phase !== GamePhase.STEAL) {
      throw new Error('Round points can only be awarded during play or a steal resolution');
    }

    if (currentState.phase === GamePhase.PLAYING && teamId !== currentState.currentRound.playingTeam) {
      throw new Error('Round points must be awarded to the team playing the round');
    }

    if (currentState.phase === GamePhase.STEAL) {
      const validRecipients = [currentState.currentRound.playingTeam, currentState.currentRound.stealTeam];
      if (!validRecipients.includes(teamId)) {
        throw new Error('Round points must be awarded through the steal resolution');
      }
    }

    const pointsToAward = currentState.currentRound.roundPoints * currentState.currentRound.multiplier;
    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';

    const updatedTeam: Team = {
      ...currentState[teamKey],
      totalScore: currentState[teamKey].totalScore + pointsToAward,
    };

    const provisionalTeamA = teamId === 'A' ? updatedTeam : currentState.teamA;
    const provisionalTeamB = teamId === 'B' ? updatedTeam : currentState.teamB;
    const gameOver = currentState.roundNumber >= currentState.maxRounds;
    const gameWinner: GameState['gameWinner'] = !gameOver
      ? null
      : provisionalTeamA.totalScore === provisionalTeamB.totalScore
        ? 'DRAW'
        : provisionalTeamA.totalScore > provisionalTeamB.totalScore ? 'A' : 'B';

    const updatedState: GameState = {
      ...currentState,
      [teamKey]: updatedTeam,
      phase: gameOver ? GamePhase.GAME_OVER : GamePhase.ROUND_ENDED,
      currentRound: null, // Clear current round
      gameWinner,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    // Send sync event
    if (this.syncService) {
      this.syncService.sendEvent(SyncEventType.POINTS_AWARDED, {
        teamId,
        points: pointsToAward,
        newScore: updatedTeam.totalScore,
      });
    }
  }

  /** Resolves the opposing team's single steal opportunity after three strikes. */
  resolveSteal(success: boolean): void {
    const currentState = this.gameStateSubject.value;
    const round = currentState?.currentRound;
    if (!currentState || !round) {
      throw new Error('No active round to resolve');
    }
    if (currentState.phase !== GamePhase.STEAL || !round.stealTeam || !round.playingTeam) {
      throw new Error('No steal opportunity is active');
    }

    this.awardPoints(success ? round.stealTeam : round.playingTeam);
  }

  /**
   * Updates a team's total score (for manual overrides)
   * @param teamId The team to update ('A' or 'B')
   * @param score The new score
   */
  updateTeamScore(teamId: 'A' | 'B', score: number): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (score < 0) {
      throw new Error('Score cannot be negative');
    }

    const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
    const updatedTeam: Team = {
      ...currentState[teamKey],
      totalScore: score,
    };
    const updatedTeamA = teamId === 'A' ? updatedTeam : currentState.teamA;
    const updatedTeamB = teamId === 'B' ? updatedTeam : currentState.teamB;
    const gameWinner: GameState['gameWinner'] =
      currentState.phase !== GamePhase.GAME_OVER
        ? currentState.gameWinner
        : updatedTeamA.totalScore === updatedTeamB.totalScore
          ? 'DRAW'
          : updatedTeamA.totalScore > updatedTeamB.totalScore
            ? 'A'
            : 'B';

    const updatedState: GameState = {
      ...currentState,
      [teamKey]: updatedTeam,
      gameWinner,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);

    // Send sync event
    if (this.syncService) {
      this.syncService.sendEvent(SyncEventType.TEAM_SCORE_CHANGED, {
        teamId,
        newScore: score,
      });
    }
  }

  /**
   * Adds a question to the queue
   * @param questionId The ID of the question to add
   */
  addToQueue(questionId: string): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    // Check if question is already in queue
    if (currentState.questionQueue.includes(questionId)) {
      console.warn(`[GameStateService] Question ${questionId} is already in queue`);
      return;
    }

    const updatedQueue = [...currentState.questionQueue, questionId];
    const updatedState: GameState = {
      ...currentState,
      questionQueue: updatedQueue,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);
    console.log(`[GameStateService] Added question to queue: ${questionId}`);
  }

  /**
   * Removes a question from the queue
   * @param questionId The ID of the question to remove
   */
  removeFromQueue(questionId: string): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    const updatedQueue = currentState.questionQueue.filter(id => id !== questionId);

    if (updatedQueue.length === currentState.questionQueue.length) {
      console.warn(`[GameStateService] Question ${questionId} not found in queue`);
      return;
    }

    const updatedState: GameState = {
      ...currentState,
      questionQueue: updatedQueue,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);
    console.log(`[GameStateService] Removed question from queue: ${questionId}`);
  }

  /**
   * Loads the next question from the queue
   * @returns true if a question was loaded, false if queue is empty
   */
  loadNextFromQueue(): boolean {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    if (currentState.questionQueue.length === 0) {
      console.warn('[GameStateService] Queue is empty');
      return false;
    }

    // Get the first question in the queue
    const [nextQuestionId, ...remainingQueue] = currentState.questionQueue;

    // Load the question (this will handle the question loading logic)
    try {
      this.loadQuestion(nextQuestionId);

      // Get the most recent state after loadQuestion completes
      const stateAfterLoad = this.gameStateSubject.value;
      if (!stateAfterLoad) {
        throw new Error('State became null after loading question');
      }

      // Update queue to remove the loaded question
      const updatedState: GameState = {
        ...stateAfterLoad,
        questionQueue: remainingQueue,
        lastUpdated: Date.now(),
      };

      this.updateState(updatedState);
      console.log(`[GameStateService] Loaded next question from queue: ${nextQuestionId}`);
      return true;
    } catch (error) {
      console.error('[GameStateService] Failed to load question from queue:', error);
      // Loading is transactional: preserve the queue when validation or lookup
      // fails so the host can retry once the blocking condition is resolved.
      throw error;
    }
  }

  /**
   * Toggles the visibility of the question text on the board
   * @param visible Whether the question should be visible (optional - if not provided, toggles current state)
   */
  toggleQuestionVisibility(visible?: boolean): void {
    const currentState = this.gameStateSubject.value;
    if (!currentState) {
      throw new Error('Game not initialized');
    }

    const newVisibility = visible !== undefined ? visible : !currentState.questionVisible;

    const updatedState: GameState = {
      ...currentState,
      questionVisible: newVisibility,
      lastUpdated: Date.now(),
    };

    this.updateState(updatedState);
  }

  /**
   * Generates a unique session ID
   * @returns A unique session ID string
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
