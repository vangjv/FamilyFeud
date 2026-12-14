import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { PersistenceService } from './persistence.service';

export type GameCue = 'buzzer' | 'reveal' | 'strike' | 'award' | 'miss';
export type GameSoundId =
  | 'theme'
  | 'good-answer'
  | 'strike'
  | 'try-again'
  | 'applause'
  | 'fast-money-answer-reveal';

export interface GameSound {
  id: GameSoundId;
  label: string;
  description: string;
  path: string;
  automatic: boolean;
}

export interface SoundboardState {
  soundId: GameSoundId | null;
  isPlaying: boolean;
}

export const GAME_SOUNDS: readonly GameSound[] = [
  {
    id: 'theme',
    label: 'Theme',
    description: 'Opening or transition music',
    path: '/sounds/theme.mp3',
    automatic: false,
  },
  {
    id: 'good-answer',
    label: 'Good Answer',
    description: 'Plays when an answer is revealed',
    path: '/sounds/good-answer.mp3',
    automatic: true,
  },
  {
    id: 'strike',
    label: 'Strike',
    description: 'Plays when a strike is added',
    path: '/sounds/strike.mp3',
    automatic: true,
  },
  {
    id: 'try-again',
    label: 'Try Again',
    description: 'Plays after a missed steal',
    path: '/sounds/try-again.mp3',
    automatic: true,
  },
  {
    id: 'applause',
    label: 'Applause',
    description: 'Plays when round points are awarded',
    path: '/sounds/applause.mp3',
    automatic: true,
  },
  {
    id: 'fast-money-answer-reveal',
    label: 'Fast Money Reveal',
    description: 'Manual Fast Money answer cue',
    path: '/sounds/fast-money-answer-reveal.mp3',
    automatic: false,
  },
];

/**
 * Host-side game audio. Supplied MP3 cues are used for game actions and manual
 * soundboard playback; failures remain optional and never block gameplay.
 */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private context: AudioContext | null = null;
  // Plain instance (no dependencies) so mute/volume survive a host reload.
  private readonly persistence = new PersistenceService();
  private readonly savedAudio = this.persistence.loadAudio();
  private mutedSubject = new BehaviorSubject(this.savedAudio?.muted ?? false);
  private volumeSubject = new BehaviorSubject(this.savedAudio?.volume ?? 0.45);
  private soundboardStateSubject = new BehaviorSubject<SoundboardState>({
    soundId: null,
    isPlaying: false,
  });
  private readonly soundboardAudio = new Map<GameSoundId, HTMLAudioElement>();
  private readonly effectAudio = new Map<GameSoundId, HTMLAudioElement>();

  readonly sounds = GAME_SOUNDS;
  readonly muted$ = this.mutedSubject.asObservable();
  readonly volume$ = this.volumeSubject.asObservable();
  readonly soundboardState$ = this.soundboardStateSubject.asObservable();

  toggleMuted(): void {
    const muted = !this.mutedSubject.value;
    this.mutedSubject.next(muted);
    this.updateAudioElements((audio) => (audio.muted = muted));
    this.persistSettings();
  }

  setVolume(value: number): void {
    const volume = Math.max(0, Math.min(1, value));
    this.volumeSubject.next(volume);
    this.updateAudioElements((audio) => (audio.volume = volume));
    this.persistSettings();
  }

  /** Restores default mute/volume (used by "reset everything"). */
  resetSettings(): void {
    this.mutedSubject.next(false);
    this.volumeSubject.next(0.45);
    this.updateAudioElements((audio) => {
      audio.muted = false;
      audio.volume = 0.45;
    });
  }

  private persistSettings(): void {
    this.persistence.saveAudio({
      muted: this.mutedSubject.value,
      volume: this.volumeSubject.value,
    });
  }

  /** Plays the cue associated with a successful game action. */
  play(cue: GameCue): void {
    if (this.mutedSubject.value || this.volumeSubject.value === 0) return;

    const soundByCue: Partial<Record<GameCue, GameSoundId>> = {
      reveal: 'good-answer',
      strike: 'strike',
      award: 'applause',
      miss: 'try-again',
    };
    const soundId = soundByCue[cue];

    if (soundId) {
      this.playEffect(soundId);
      return;
    }

    // There is no supplied face-off buzzer file, so retain the short original
    // feedback tone for that one action.
    this.playBuzzerTone();
  }

  /** Plays or pauses one manual soundboard track without interrupting game cues. */
  toggleSoundboard(soundId: GameSoundId): void {
    const current = this.soundboardStateSubject.value;
    const audio = this.getAudio(this.soundboardAudio, soundId);

    if (current.soundId === soundId && current.isPlaying) {
      audio.pause();
      this.soundboardStateSubject.next({ soundId, isPlaying: false });
      return;
    }

    if (current.soundId && current.soundId !== soundId) {
      const previous = this.soundboardAudio.get(current.soundId);
      previous?.pause();
      if (previous) previous.currentTime = 0;
    }

    this.soundboardStateSubject.next({ soundId, isPlaying: true });
    this.safePlay(audio, () => {
      if (this.soundboardStateSubject.value.soundId === soundId) {
        this.soundboardStateSubject.next({ soundId, isPlaying: false });
      }
    });
  }

  stopSoundboard(): void {
    const current = this.soundboardStateSubject.value;
    if (current.soundId) {
      const audio = this.soundboardAudio.get(current.soundId);
      audio?.pause();
      if (audio) audio.currentTime = 0;
    }
    this.soundboardStateSubject.next({ soundId: null, isPlaying: false });
  }

  private playEffect(soundId: GameSoundId): void {
    try {
      const audio = this.getAudio(this.effectAudio, soundId);
      audio.pause();
      audio.currentTime = 0;
      this.safePlay(audio);
    } catch {
      // Optional feedback only.
    }
  }

  private getAudio(
    collection: Map<GameSoundId, HTMLAudioElement>,
    soundId: GameSoundId,
  ): HTMLAudioElement {
    const existing = collection.get(soundId);
    if (existing) return existing;

    const sound = GAME_SOUNDS.find((candidate) => candidate.id === soundId);
    if (!sound) throw new Error(`Unknown sound: ${soundId}`);

    const audio = new Audio(sound.path);
    audio.preload = 'auto';
    audio.volume = this.volumeSubject.value;
    audio.muted = this.mutedSubject.value;
    if (collection === this.soundboardAudio) {
      audio.addEventListener('ended', () => {
        if (this.soundboardStateSubject.value.soundId === soundId) {
          this.soundboardStateSubject.next({ soundId, isPlaying: false });
          audio.currentTime = 0;
        }
      });
    }
    collection.set(soundId, audio);
    return audio;
  }

  private safePlay(audio: HTMLAudioElement, onFailure?: () => void): void {
    try {
      const playResult = audio.play();
      if (playResult) {
        void playResult.catch(() => onFailure?.());
      }
    } catch {
      onFailure?.();
    }
  }

  private updateAudioElements(update: (audio: HTMLAudioElement) => void): void {
    for (const audio of [...this.soundboardAudio.values(), ...this.effectAudio.values()]) {
      update(audio);
    }
  }

  private playBuzzerTone(): void {
    try {
      this.context ??= new AudioContext();
      const context = this.context;

      if (context.state === 'suspended') {
        void context
          .resume()
          .then(() => this.scheduleBuzzer(context))
          .catch(() => {
            // Optional feedback only.
          });
        return;
      }

      this.scheduleBuzzer(context);
    } catch {
      // Optional feedback only.
    }
  }

  private scheduleBuzzer(context: AudioContext): void {
    const now = context.currentTime;
    const duration = 0.22;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(220, now);
    gain.gain.setValueAtTime(this.volumeSubject.value * 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }
}
