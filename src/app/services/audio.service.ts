import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type GameCue = 'buzzer' | 'reveal' | 'strike' | 'award';

/** Original synthesized feedback; audio failure never blocks gameplay. */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private context: AudioContext | null = null;
  private mutedSubject = new BehaviorSubject(false);
  private volumeSubject = new BehaviorSubject(0.45);

  readonly muted$ = this.mutedSubject.asObservable();
  readonly volume$ = this.volumeSubject.asObservable();

  toggleMuted(): void { this.mutedSubject.next(!this.mutedSubject.value); }
  setVolume(value: number): void { this.volumeSubject.next(Math.max(0, Math.min(1, value))); }

  play(cue: GameCue): void {
    if (this.mutedSubject.value || this.volumeSubject.value === 0) return;
    try {
      this.context ??= new AudioContext();
      const context = this.context;

      if (context.state === 'suspended') {
        void context.resume()
          .then(() => this.scheduleCue(context, cue))
          .catch(() => { /* optional feedback only */ });
        return;
      }

      this.scheduleCue(context, cue);
    } catch { /* optional feedback only */ }
  }

  private scheduleCue(context: AudioContext, cue: GameCue): void {
    const now = context.currentTime;
    const settings: Record<GameCue, [number, number, OscillatorType]> = {
      buzzer: [220, 0.22, 'square'], reveal: [660, 0.16, 'sine'],
      strike: [130, 0.28, 'sawtooth'], award: [880, 0.34, 'triangle'],
    };
    const [frequency, duration, type] = settings[cue];
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(this.volumeSubject.value * 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }
}
