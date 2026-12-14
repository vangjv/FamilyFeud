import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameStateService } from '../../../services/game-state.service';
import { HostShortcutService } from '../../../services/host-shortcut.service';
import { GamePhase } from '../../../models/game-phase';
import { AudioService } from '../../../services/audio.service';
import { HostConfirmService } from '../live/host-confirm.service';

type TeamId = 'A' | 'B';

/**
 * "Control" card of the live console: who has control of the round, plus the manual
 * face-off controls (give control, wrong face-off answer, reset buzzers) and the
 * "steal succeeded" resolution.
 *
 * Show question / Open buzzers / Play / Pass live in the next-step bar. Buzz handling
 * itself lives in GameStateService (root), so a buzz is recorded even when this
 * component is not rendered.
 */
@Component({
  selector: 'app-buzzer-control-panel',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './buzzer-control-panel.component.html',
  styleUrl: './buzzer-control-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BuzzerControlPanelComponent {
  private readonly gameStateService = inject(GameStateService);
  private readonly audioService = inject(AudioService);
  private readonly confirm = inject(HostConfirmService);
  protected readonly shortcuts = inject(HostShortcutService);

  protected readonly GamePhase = GamePhase;
  protected readonly teamIds: TeamId[] = ['A', 'B'];

  readonly gameState = this.gameStateService.state;
  readonly round = computed(() => this.gameState()?.currentRound ?? null);
  readonly isBuzzerActive = computed(() => this.round()?.buzzersOpen ?? false);
  readonly faceOffWinner = computed(() => this.round()?.faceOff?.winner ?? null);
  readonly playingTeam = computed(() => this.round()?.playingTeam ?? null);
  readonly stealTeam = computed(() => this.round()?.stealTeam ?? null);
  readonly decision = computed(() => this.round()?.decision ?? null);
  readonly currentPhase = computed(() => this.gameState()?.phase ?? GamePhase.SETUP);
  readonly faceOffMisses = computed(() => this.round()?.faceOffMisses ?? 0);
  readonly bankTotal = computed(
    () => (this.round()?.roundPoints ?? 0) * (this.round()?.multiplier ?? 1)
  );

  /** Manual control is offered from question load until Play/Pass. */
  readonly inFaceOff = computed(() => {
    const phase = this.currentPhase();
    return (
      phase === GamePhase.QUESTION_LOADED ||
      phase === GamePhase.FACE_OFF ||
      phase === GamePhase.DECISION
    );
  });

  readonly canMarkFaceOffMiss = computed(() => {
    const phase = this.currentPhase();
    return phase === GamePhase.FACE_OFF || phase === GamePhase.DECISION;
  });

  /** Reset is legal in the same phases as a face-off miss. */
  readonly canResetBuzzers = this.canMarkFaceOffMiss;

  resetBuzzers(): void {
    this.gameStateService.resetBuzzers();
  }

  giveControl(teamId: TeamId): void {
    this.gameStateService.setFaceOffWinner(teamId);
  }

  faceOffMiss(): void {
    if (this.gameStateService.addFaceOffMiss().ok) {
      this.audioService.play('strike');
    }
  }

  /** Steal accepted without naming an answer on the list. */
  stealSucceeded(): void {
    const team = this.teamName(this.stealTeam());
    this.confirm.roundEnding(
      'steal-success',
      `Steal succeeded — ${team} takes ${this.bankTotal()} points`,
      'Confirm steal',
      () => {
        if (this.gameStateService.resolveSteal(true).ok) this.audioService.play('award');
      }
    );
  }

  teamName(teamId: TeamId | null): string {
    const state = this.gameState();
    if (!teamId) return '';
    if (!state) return teamId === 'A' ? 'Team A' : 'Team B';
    return teamId === 'A' ? state.teamA.name : state.teamB.name;
  }
}
