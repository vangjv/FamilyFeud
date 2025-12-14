import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import { GameStateService } from '../../../services/game-state.service';
import { BuzzerService } from '../../../services/buzzer.service';
import { GameState } from '../../../models/game-state';
import { GamePhase } from '../../../models/game-phase';
import { RoundPhase } from '../../../models/round-phase';

/**
 * Component for controlling face-off buzzer functionality.
 * Allows host to start/reset face-offs and make Play/Pass decisions.
 */
@Component({
  selector: 'app-buzzer-control-panel',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './buzzer-control-panel.component.html',
  styleUrl: './buzzer-control-panel.component.scss',
})
export class BuzzerControlPanelComponent implements OnInit, OnDestroy {
  gameState: GameState | null = null;
  isBuzzerActive = false;
  faceOffWinner: 'A' | 'B' | null = null;
  
  private subscriptions: Subscription[] = [];

  constructor(
    private gameStateService: GameStateService,
    private buzzerService: BuzzerService
  ) {}

  ngOnInit(): void {
    // Subscribe to game state changes
    this.subscriptions.push(
      this.gameStateService.gameState$.subscribe((state) => {
        this.gameState = state;
        this.faceOffWinner = state?.currentRound?.faceOff?.winner || null;
      })
    );

    // Subscribe to buzzer active state
    this.subscriptions.push(
      this.buzzerService.isActive$.subscribe((isActive) => {
        this.isBuzzerActive = isActive;
      })
    );

    // Subscribe to buzzer press events
    this.subscriptions.push(
      this.buzzerService.buzzerPressed$.subscribe((buzzerEvent) => {
        console.log('[BuzzerControlPanel] Buzzer pressed:', buzzerEvent);
        this.gameStateService.recordFaceOffWinner(
          buzzerEvent.teamId,
          buzzerEvent.timestamp,
          buzzerEvent.keyPressed
        );
      })
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
  }

  /**
   * Checks if the Start Face-off button should be enabled
   */
  canStartFaceOff(): boolean {
    if (!this.gameState?.currentRound) {
      return false;
    }

    const phase = this.gameState.phase;
    return (
      phase === GamePhase.QUESTION_LOADED ||
      (phase === GamePhase.FACE_OFF && !this.isBuzzerActive)
    );
  }

  /**
   * Checks if the Reset Buzzers button should be enabled
   */
  canResetBuzzers(): boolean {
    return (
      this.gameState?.phase === GamePhase.DECISION ||
      (this.gameState?.phase === GamePhase.FACE_OFF && !!this.gameState?.currentRound?.faceOff)
    );
  }

  /**
   * Checks if decision buttons (Play/Pass) should be enabled
   */
  canMakeDecision(): boolean {
    return this.gameState?.phase === GamePhase.DECISION;
  }

  /**
   * Starts the face-off and activates buzzers
   */
  startFaceOff(): void {
    if (!this.canStartFaceOff()) {
      return;
    }

    const state = this.gameState;
    if (!state) {
      return;
    }

    // Start face-off in game state
    this.gameStateService.startFaceOff();

    // Activate buzzers with team keys
    this.buzzerService.activateBuzzers(
      state.teamA.buzzerKey,
      state.teamB.buzzerKey
    );
  }

  /**
   * Resets the buzzers to allow a retry
   */
  resetBuzzers(): void {
    if (!this.canResetBuzzers()) {
      return;
    }

    // Deactivate any active buzzers
    this.buzzerService.deactivateBuzzers();

    // Reset face-off state
    this.gameStateService.resetBuzzers();

    // Reactivate buzzers
    if (this.gameState) {
      this.buzzerService.activateBuzzers(
        this.gameState.teamA.buzzerKey,
        this.gameState.teamB.buzzerKey
      );
    }
  }

  /**
   * Records the Play decision
   */
  selectPlay(): void {
    if (!this.canMakeDecision()) {
      return;
    }

    this.gameStateService.recordDecision('PLAY');
  }

  /**
   * Records the Pass decision
   */
  selectPass(): void {
    if (!this.canMakeDecision()) {
      return;
    }

    this.gameStateService.recordDecision('PASS');
  }

  /**
   * Gets the team name for the face-off winner
   */
  getWinnerName(): string {
    if (!this.faceOffWinner || !this.gameState) {
      return '';
    }

    return this.faceOffWinner === 'A'
      ? this.gameState.teamA.name
      : this.gameState.teamB.name;
  }

  /**
   * Gets the current game phase for display
   */
  get currentPhase(): GamePhase | undefined {
    return this.gameState?.phase;
  }

  /**
   * Get GamePhase enum for template
   */
  get GamePhase() {
    return GamePhase;
  }
}
