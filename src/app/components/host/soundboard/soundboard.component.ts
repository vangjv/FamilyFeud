import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import {
  AudioService,
  GameSoundId,
  SoundboardState,
} from '../../../services/audio.service';

@Component({
  selector: 'app-soundboard',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatIconModule],
  templateUrl: './soundboard.component.html',
  styleUrl: './soundboard.component.scss',
})
export class SoundboardComponent {
  private readonly audioService = inject(AudioService);

  readonly sounds = this.audioService.sounds;
  readonly muted$ = this.audioService.muted$;
  readonly volume$ = this.audioService.volume$;
  readonly state$ = this.audioService.soundboardState$;

  toggle(soundId: GameSoundId): void {
    this.audioService.toggleSoundboard(soundId);
  }

  stop(): void {
    this.audioService.stopSoundboard();
  }

  toggleMuted(): void {
    this.audioService.toggleMuted();
  }

  setVolume(event: Event): void {
    this.audioService.setVolume(Number((event.target as HTMLInputElement).value));
  }

  isPlaying(state: SoundboardState, soundId: GameSoundId): boolean {
    return state.soundId === soundId && state.isPlaying;
  }

  actionLabel(state: SoundboardState, soundId: GameSoundId, label: string): string {
    return `${this.isPlaying(state, soundId) ? 'Pause' : 'Play'} ${label}`;
  }
}
