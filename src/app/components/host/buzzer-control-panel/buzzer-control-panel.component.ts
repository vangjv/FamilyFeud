import { Component, OnInit, OnDestroy, signal, computed } from '@angular/core';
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
import { AudioService } from '../../../services/audio.service';
import { ScoreControlPanelComponent } from '../score-control-panel/score-control-panel.component';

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
    ScoreControlPanelComponent,
  ],
  templateUrl: './buzzer-control-panel.component.html',
  styleUrl: './buzzer-control-panel.component.scss',
})
export class BuzzerControlPanelComponent implements OnInit, OnDestroy {
  gameState = signal<GameState | null>(null);
  isBuzzerActive = signal<boolean>(false);
  faceOffWinner = computed(() => this.gameState()?.currentRound?.faceOff?.winner || null);
  currentPhase = computed(() => this.gameState()?.phase);
  protected readonly GamePhase = GamePhase;

  private subscriptions: Subscription[] = [];

  constructor(
    private gameStateService: GameStateService,
    private buzzerService: BuzzerService,
    private audioService: AudioService
  ) {}

  ngOnInit(): void {
    // Subscribe to game state changes
    this.subscriptions.push(
      this.gameStateService.gameState$.subscribe((state) => {
        this.gameState.set(state);
      })
    );

    // Subscribe to buzzer active state
    this.subscriptions.push(
      this.buzzerService.isActive$.subscribe((isActive) => {
        this.isBuzzerActive.set(isActive);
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
        this.audioService.play('buzzer');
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
    const state = this.gameState();
    if (!state?.currentRound) {
      return false;
    }

    const phase = state.phase;
    return (
      phase === GamePhase.QUESTION_LOADED ||
      (phase === GamePhase.FACE_OFF && !this.isBuzzerActive())
    );
  }

  /**
   * Checks if the Reset Buzzers button should be enabled
   */
  canResetBuzzers(): boolean {
    const state = this.gameState();
    return (
      state?.phase === GamePhase.DECISION ||
      state?.phase === GamePhase.FACE_OFF
    );
  }

  /**
   * Checks if decision buttons (Play/Pass) should be enabled
   */
  canMakeDecision(): boolean {
    return this.gameState()?.phase === GamePhase.DECISION;
  }

  /**
   * Starts the face-off and activates buzzers
   */
  startFaceOff(): void {
    if (!this.canStartFaceOff()) {
      return;
    }

    const state = this.gameState();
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
    const state = this.gameState();
    if (state) {
      this.buzzerService.activateBuzzers(
        state.teamA.buzzerKey,
        state.teamB.buzzerKey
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
    const winner = this.faceOffWinner();
    const state = this.gameState();
    if (!winner || !state) {
      return '';
    }

    return winner === 'A'
      ? state.teamA.name
      : state.teamB.name;
  }

  getPlayingTeamName(): string {
    const state = this.gameState();
    if (!state?.currentRound?.playingTeam) {
      return '';
    }

    return state.currentRound.playingTeam === 'A' ? state.teamA.name : state.teamB.name;
  }


}
