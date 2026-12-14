import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameStateService, MAX_SCORE } from '../../../services/game-state.service';
import { HostShortcutService } from '../../../services/host-shortcut.service';
import { GamePhase } from '../../../models/game-phase';
import { AudioService } from '../../../services/audio.service';
import { HostConfirmService } from '../live/host-confirm.service';

type TeamId = 'A' | 'B';

/**
 * Strikes card and the collapsible "Corrections" area of the live console:
 * remove strike, switch playing team, discard question, manual score set / adjust.
 * Awarding and steal resolution live in the next-step bar and the Control card.
 */
@Component({
  selector: 'app-score-control-panel',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './score-control-panel.component.html',
  styleUrl: './score-control-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScoreControlPanelComponent {
  private readonly gameStateService = inject(GameStateService);
  private readonly audioService = inject(AudioService);
  private readonly confirm = inject(HostConfirmService);
  protected readonly shortcuts = inject(HostShortcutService);

  protected readonly GamePhase = GamePhase;
  protected readonly maxScore = MAX_SCORE;
  protected readonly teamIds: TeamId[] = ['A', 'B'];
  protected readonly adjustments = [-10, -5, -1, 1, 5, 10];
  protected readonly strikeSlots = [1, 2, 3];

  private readonly state = this.gameStateService.state;
  readonly round = computed(() => this.state()?.currentRound ?? null);
  readonly gamePhase = computed(() => this.state()?.phase ?? null);
  readonly strikeCount = computed(() => this.round()?.strikeCount ?? 0);
  readonly allAnswersRevealed = this.gameStateService.allAnswersRevealed;

  /** Corrections start open; the host can fold them away. */
  readonly correctionsOpen = signal(true);

  /**
   * Text the host is typing into each override field. null = not editing, so the
   * field shows the live score. A typed value is NOT overwritten by state changes.
   */
  private readonly drafts = signal<Record<TeamId, string | null>>({ A: null, B: null });
  readonly overrideError = signal<Record<TeamId, string | null>>({ A: null, B: null });

  readonly canAddStrike = computed(
    () =>
      this.gamePhase() === GamePhase.PLAYING &&
      this.strikeCount() < 3 &&
      !this.allAnswersRevealed()
  );

  readonly canRemoveStrike = computed(() => {
    const phase = this.gamePhase();
    return (phase === GamePhase.PLAYING || phase === GamePhase.STEAL) && this.strikeCount() > 0;
  });

  readonly canSwitchTeam = computed(() => {
    const phase = this.gamePhase();
    return phase === GamePhase.DECISION || phase === GamePhase.PLAYING || phase === GamePhase.STEAL;
  });

  /** True while a loaded round has not been scored yet (discard is possible). */
  readonly canDiscard = computed(
    () => this.round() !== null && this.gamePhase() !== GamePhase.ROUND_ENDED
  );

  /** Why Add Strike is unavailable; shown under the strike lamps. */
  readonly strikeHint = computed(() => {
    switch (this.gamePhase()) {
      case GamePhase.PLAYING:
        return this.allAnswersRevealed() ? 'Every answer is revealed.' : null;
      case GamePhase.STEAL:
        return 'Steal attempt. Removing a strike cancels it.';
      case GamePhase.FACE_OFF:
      case GamePhase.DECISION:
        return 'Face-off: use “Wrong answer (no strike)”.';
      case GamePhase.ROUND_ENDED:
        return 'Round scored.';
      default:
        return 'Strikes count once a team is playing.';
    }
  });

  teamName(teamId: TeamId): string {
    const state = this.state();
    if (!state) return teamId === 'A' ? 'Team A' : 'Team B';
    return teamId === 'A' ? state.teamA.name : state.teamB.name;
  }

  /** Team that currently has control: the playing team, or the face-off winner before Play/Pass. */
  controllingTeamName(): string {
    const round = this.round();
    const teamId = round?.playingTeam ?? round?.faceOff?.winner ?? null;
    return teamId ? this.teamName(teamId) : '';
  }

  draft(teamId: TeamId): string {
    const draft = this.drafts()[teamId];
    if (draft !== null) return draft;
    const state = this.state();
    return String((teamId === 'A' ? state?.teamA.totalScore : state?.teamB.totalScore) ?? 0);
  }

  onDraftInput(teamId: TeamId, event: Event): void {
    this.drafts.update((drafts) => ({
      ...drafts,
      [teamId]: (event.target as HTMLInputElement).value,
    }));
    this.overrideError.update((errors) => ({ ...errors, [teamId]: null }));
  }

  toggleCorrections(): void {
    this.correctionsOpen.update((open) => !open);
  }

  addStrike(): void {
    if (this.gameStateService.addStrike().ok) {
      this.audioService.play('strike');
    }
  }

  removeStrike(): void {
    this.gameStateService.removeStrike();
  }

  switchPlayingTeam(): void {
    this.gameStateService.switchPlayingTeam();
  }

  discardQuestion(): void {
    this.confirm.request(
      'discard-question',
      'Discard this question? The round is not counted and no points are awarded.',
      'Discard question',
      () => this.gameStateService.discardQuestion()
    );
  }

  /** Submits the typed override. Empty, decimal and out-of-range values are rejected. */
  updateScore(teamId: TeamId): void {
    const text = this.draft(teamId).trim();
    // Number('') is 0, so an empty field must be rejected before converting.
    const score = /^\d+$/.test(text) ? Number(text) : null;
    const result = this.gameStateService.updateTeamScore(teamId, score);
    if (result.ok) {
      this.drafts.update((drafts) => ({ ...drafts, [teamId]: null }));
      this.overrideError.update((errors) => ({ ...errors, [teamId]: null }));
    } else {
      this.overrideError.update((errors) => ({ ...errors, [teamId]: result.error ?? 'Invalid score' }));
    }
  }

  adjustScore(teamId: TeamId, delta: number): void {
    if (this.gameStateService.adjustScore(teamId, delta).ok) {
      this.drafts.update((drafts) => ({ ...drafts, [teamId]: null }));
      this.overrideError.update((errors) => ({ ...errors, [teamId]: null }));
    }
  }
}
