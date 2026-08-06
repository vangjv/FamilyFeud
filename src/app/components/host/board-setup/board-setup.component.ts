import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { GameStateService } from '../../../services/game-state.service';
import { BoardSettings } from '../../../models/board-settings';
import { AudioService } from '../../../services/audio.service';

@Component({
  selector: 'app-board-setup',
  standalone: true,
  imports: [CommonModule, MatSlideToggleModule, MatCardModule, MatIconModule],
  templateUrl: './board-setup.component.html',
  styleUrl: './board-setup.component.scss'
})
export class BoardSetupComponent {
  private gameStateService = inject(GameStateService);
  private audioService = inject(AudioService);

  gameState$ = this.gameStateService.gameState$;
  muted$ = this.audioService.muted$;
  volume$ = this.audioService.volume$;

  toggleHighContrast(currentSettings: BoardSettings) {
    this.gameStateService.updateBoardSettings({
      ...currentSettings,
      highContrastMode: !currentSettings.highContrastMode
    });
  }

  toggleLargeText(currentSettings: BoardSettings) {
    this.gameStateService.updateBoardSettings({
      ...currentSettings,
      largeTextMode: !currentSettings.largeTextMode
    });
  }

  toggleConnectionStatus(currentSettings: BoardSettings) {
    this.gameStateService.updateBoardSettings({
      ...currentSettings,
      showConnectionStatus: !currentSettings.showConnectionStatus
    });
  }

  toggleMuted(): void { this.audioService.toggleMuted(); }
  setVolume(event: Event): void { this.audioService.setVolume(Number((event.target as HTMLInputElement).value)); }
}
