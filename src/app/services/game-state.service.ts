import { Injectable, signal } from '@angular/core';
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

  constructor() {}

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
   * Generates a unique session ID
   * @returns A unique session ID string
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
