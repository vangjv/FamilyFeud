import { Component, Input } from '@angular/core';
import { Round } from '../../../models/round';
import { GamePhase } from '../../../models/game-phase';
import { FitTextDirective } from '../../shared/fit-text/fit-text.directive';

/** What the status strip under the question announces. */
interface StatusStrip {
  /** Identity: a new key re-creates the strip so its entrance plays once per announcement. */
  key: string;
  kind: 'info' | 'faceoff' | 'control' | 'play' | 'pass' | 'steal';
  label: string;
  team: string;
  hint: string;
}

/** Result of a scored round, shown in place of the strip while the phase is ROUND_ENDED. */
interface ResultBanner {
  lead: string;
  points: string;
  team: string;
  detail: string;
}

/**
 * Question panel plus the status row beneath it.
 *
 * The question stays up for the whole round whenever `questionVisible` is true;
 * face-off control, Play/Pass and steal are announced in the strip and never
 * replace it. When the round is scored the strip becomes the result banner.
 */
@Component({
  selector: 'app-question-display',
  standalone: true,
  imports: [FitTextDirective],
  templateUrl: './question-display.component.html',
  styleUrl: './question-display.component.scss',
})
export class QuestionDisplayComponent {
  @Input() currentRound: Round | null = null;
  @Input() gamePhase: GamePhase | null = null;
  @Input() teamAName = 'Team A';
  @Input() teamBName = 'Team B';
  @Input() questionVisible = true;

  get hasQuestion(): boolean {
    return !!this.currentRound?.question;
  }

  get questionText(): string {
    return this.currentRound?.question?.questionText || '';
  }

  /** Answers actually on the board (the grid shows at most eight). */
  get answerCount(): number {
    return Math.min(8, this.currentRound?.question?.answers?.length || 0);
  }

  get answersLabel(): string {
    return `${this.answerCount} ${this.answerCount === 1 ? 'answer' : 'answers'} on the board`;
  }

  /** Zero or one strip, as a list so the template can key it. */
  get strips(): StatusStrip[] {
    const strip = this.buildStrip();
    return strip ? [strip] : [];
  }

  get result(): ResultBanner | null {
    const result = this.currentRound?.roundResult;
    if (this.gamePhase !== GamePhase.ROUND_ENDED || !result) {
      return null;
    }

    const lead = result.viaSteal === 'stolen' ? 'Steal!' : result.viaSteal === 'defended' ? 'No steal' : '';
    return {
      lead,
      points: `${result.points} ${result.points === 1 ? 'point' : 'points'} to`,
      team: this.teamName(result.teamId),
      detail: result.multiplier > 1 ? `${result.basePoints} × ${result.multiplier}` : '',
    };
  }

  private teamName(teamId: 'A' | 'B' | null | undefined): string {
    return teamId === 'A' ? this.teamAName : teamId === 'B' ? this.teamBName : '';
  }

  private buildStrip(): StatusStrip | null {
    const round = this.currentRound;
    if (!round) {
      return null;
    }

    switch (this.gamePhase) {
      case GamePhase.QUESTION_LOADED:
        // When the question is hidden the panel itself carries the answer count.
        return this.questionVisible
          ? { key: 'info', kind: 'info', label: this.answersLabel, team: '', hint: '' }
          : { key: 'info', kind: 'info', label: 'Question coming up', team: '', hint: '' };

      case GamePhase.FACE_OFF:
        if (round.faceOff) {
          return this.controlStrip(round);
        }
        // Lamps and "Buzzers open" only while the host's buzzers really are armed.
        return round.buzzersOpen
          ? { key: 'faceoff', kind: 'faceoff', label: 'Face-off', team: '', hint: 'Buzzers open' }
          : { key: 'faceoff-closed', kind: 'info', label: 'Face-off', team: '', hint: '' };

      case GamePhase.DECISION:
        return round.faceOff ? this.controlStrip(round) : null;

      case GamePhase.PLAYING: {
        const passed = round.decision === 'PASS';
        return {
          key: `playing-${round.playingTeam}-${round.decision}`,
          kind: passed ? 'pass' : 'play',
          label: passed ? 'Passed · now playing' : 'Playing',
          team: this.teamName(round.playingTeam),
          hint: '',
        };
      }

      case GamePhase.STEAL:
        return {
          key: `steal-${round.stealTeam}`,
          kind: 'steal',
          label: 'Chance to steal',
          team: this.teamName(round.stealTeam),
          hint: '',
        };

      default:
        return null;
    }
  }

  private controlStrip(round: Round): StatusStrip {
    const winner = round.faceOff!.winner;
    return {
      key: `control-${winner}`,
      kind: 'control',
      label: round.faceOff!.keyPressed === 'manual' ? 'In control' : 'Buzzed first',
      team: this.teamName(winner),
      hint: 'Play or pass?',
    };
  }
}
