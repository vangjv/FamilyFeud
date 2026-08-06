import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Round } from '../../../models/round';
import { RoundPhase } from '../../../models/round-phase';
import { GamePhase } from '../../../models/game-phase';

/**
 * Component that displays the current question and game state on the Board.
 * Shows question text, face-off status, winner, and Play/Pass decisions.
 */
@Component({
  selector: 'app-question-display',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './question-display.component.html',
  styleUrl: './question-display.component.scss',
})
export class QuestionDisplayComponent implements OnChanges {
  @Input() currentRound: Round | null = null;
  @Input() gamePhase: GamePhase | null = null;
  @Input() teamAName: string = 'Team A';
  @Input() teamBName: string = 'Team B';
  @Input() questionVisible: boolean = true;

  showFaceOffIndicator = false;
  faceOffWinner: 'A' | 'B' | null = null;
  decision: 'PLAY' | 'PASS' | null = null;
  playingTeamName: string = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['currentRound'] || changes['gamePhase']) {
      this.updateDisplay();
    }
  }

  /**
   * Updates the display based on current round and game phase
   */
  private updateDisplay(): void {
    // Show face-off indicator when in FACEOFF phase
    this.showFaceOffIndicator = this.gamePhase === GamePhase.FACE_OFF;

    // Show winner when face-off is complete
    if (this.currentRound?.faceOff) {
      this.faceOffWinner = this.currentRound.faceOff.winner;
    } else {
      this.faceOffWinner = null;
    }

    // Show decision when made
    this.decision = this.currentRound?.decision || null;

    // Determine playing team name
    if (this.currentRound?.playingTeam) {
      this.playingTeamName =
        this.currentRound.playingTeam === 'A' ? this.teamAName : this.teamBName;
    } else {
      this.playingTeamName = '';
    }
  }

  /**
   * Gets the question text to display
   */
  get questionText(): string {
    return this.currentRound?.question?.questionText || '';
  }

  /**
   * Gets the winner team name
   */
  get winnerName(): string {
    if (!this.faceOffWinner) {
      return '';
    }
    return this.faceOffWinner === 'A' ? this.teamAName : this.teamBName;
  }

  /**
   * Checks if question is loaded
   */
  get hasQuestion(): boolean {
    return !!this.currentRound?.question;
  }

  /**
   * Gets the number of answers for the current question
   */
  get answerCount(): number {
    return this.currentRound?.question?.answers?.length || 0;
  }

  /**
   * Gets decision display text
   */
  get decisionText(): string {
    if (!this.decision) {
      return '';
    }
    return this.decision === 'PLAY'
      ? `${this.playingTeamName} chose to PLAY!`
      : `${this.playingTeamName} is playing (opponent passed)!`;
  }

  /**
   * Checks if we should show the decision
   */
  get showDecision(): boolean {
    return this.gamePhase === GamePhase.PLAYING && !!this.decision;
  }

  /**
   * Checks if we should show ONLY the decision (hide question/answers count)
   * Decision message shows when:
   * 1. We're in PLAYING phase with a decision made
   * 2. AND the question is hidden
   */
  get showDecisionOnly(): boolean {
    return this.showDecision && !this.questionVisible;
  }

  get showSteal(): boolean {
    return this.gamePhase === GamePhase.STEAL && !!this.currentRound?.stealTeam;
  }

  get stealTeamName(): string {
    return this.currentRound?.stealTeam === 'A' ? this.teamAName : this.teamBName;
  }
}
