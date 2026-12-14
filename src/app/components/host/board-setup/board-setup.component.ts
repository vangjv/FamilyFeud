import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSliderModule } from '@angular/material/slider';
import { GameStateService } from '../../../services/game-state.service';
import { AudioService } from '../../../services/audio.service';
import { BoardSettings } from '../../../models/board-settings';

type BoardToggle = 'highContrastMode' | 'largeTextMode' | 'showConnectionStatus';

/**
 * Setup: board display options and the one "Sound" section (mute + volume, the
 * same setting the soundboard in Game Control uses).
 */
@Component({
  selector: 'app-board-setup',
  imports: [MatIconModule, MatSlideToggleModule, MatSliderModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-setup.component.html',
  styleUrl: './board-setup.component.scss',
})
export class BoardSetupComponent {
  private readonly gameStateService = inject(GameStateService);
  private readonly audioService = inject(AudioService);

  protected readonly settings = computed<BoardSettings | null>(
    () => this.gameStateService.state()?.boardSettings ?? null
  );

  protected readonly muted = toSignal(this.audioService.muted$, { initialValue: false });
  private readonly volume = toSignal(this.audioService.volume$, { initialValue: 0 });
  /** Volume as a whole percentage (0–100). */
  protected readonly volumePercent = computed(() => Math.round(this.volume() * 100));

  protected toggle(setting: BoardToggle): void {
    const current = this.settings();
    if (!current) return;
    this.gameStateService.updateBoardSettings({ ...current, [setting]: !current[setting] });
  }

  protected setSoundOn(on: boolean): void {
    if (on === this.muted()) {
      this.audioService.toggleMuted();
    }
  }

  protected setVolumePercent(percent: number): void {
    this.audioService.setVolume(percent / 100);
  }
}
