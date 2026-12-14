import { AudioService } from './audio.service';

class MockAudio {
  static instances: MockAudio[] = [];
  static playFactory: (audio: MockAudio) => Promise<void> = () => Promise.resolve();

  preload = '';
  volume = 1;
  muted = false;
  currentTime = 0;
  readonly listeners = new Map<string, EventListener[]>();
  readonly play = jasmine
    .createSpy('audio.play')
    .and.callFake(() => MockAudio.playFactory(this));
  readonly pause = jasmine.createSpy('audio.pause');

  constructor(readonly src = '') {
    MockAudio.instances.push(this);
  }

  addEventListener(type: string, listener: EventListener): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  dispatch(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(new Event(type));
    }
  }
}

class MockAudioContext {
  static state: AudioContextState = 'running';
  static resumeFactory: () => Promise<void> = () => Promise.resolve();
  static instances: MockAudioContext[] = [];

  readonly currentTime = 12;
  readonly destination = {} as AudioDestinationNode;
  state = MockAudioContext.state;
  readonly resume = jasmine
    .createSpy('resume')
    .and.callFake(() => MockAudioContext.resumeFactory());
  readonly oscillator = {
    type: 'sine' as OscillatorType,
    frequency: {
      setValueAtTime: jasmine.createSpy('frequency.setValueAtTime'),
    },
    connect: jasmine.createSpy('oscillator.connect').and.callFake((target: AudioNode) => target),
    start: jasmine.createSpy('oscillator.start'),
    stop: jasmine.createSpy('oscillator.stop'),
  } as unknown as OscillatorNode;
  readonly gain = {
    gain: {
      setValueAtTime: jasmine.createSpy('gain.setValueAtTime'),
      exponentialRampToValueAtTime: jasmine.createSpy('gain.exponentialRampToValueAtTime'),
    },
    connect: jasmine.createSpy('gain.connect'),
  } as unknown as GainNode;
  readonly createOscillator = jasmine.createSpy('createOscillator').and.returnValue(this.oscillator);
  readonly createGain = jasmine.createSpy('createGain').and.returnValue(this.gain);

  constructor() {
    MockAudioContext.instances.push(this);
  }
}

describe('AudioService', () => {
  let originalAudio: PropertyDescriptor | undefined;
  let originalAudioContext: PropertyDescriptor | undefined;

  beforeEach(() => {
    localStorage.clear();
    originalAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
    originalAudioContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
    MockAudio.instances = [];
    MockAudio.playFactory = () => Promise.resolve();
    MockAudioContext.state = 'running';
    MockAudioContext.resumeFactory = () => Promise.resolve();
    MockAudioContext.instances = [];
    Object.defineProperty(globalThis, 'Audio', {
      configurable: true,
      writable: true,
      value: MockAudio,
    });
    Object.defineProperty(globalThis, 'AudioContext', {
      configurable: true,
      writable: true,
      value: MockAudioContext,
    });
  });

  afterEach(() => {
    restoreGlobal('Audio', originalAudio);
    restoreGlobal('AudioContext', originalAudioContext);
  });

  it('maps automatic game actions to the supplied MP3 files', () => {
    const service = new AudioService();

    service.play('reveal');
    service.play('strike');
    service.play('award');
    service.play('miss');

    expect(MockAudio.instances.map((audio) => audio.src)).toEqual([
      '/sounds/good-answer.mp3',
      '/sounds/strike.mp3',
      '/sounds/applause.mp3',
      '/sounds/try-again.mp3',
    ]);
    for (const audio of MockAudio.instances) {
      expect(audio.preload).toBe('auto');
      expect(audio.volume).toBe(0.45);
      expect(audio.pause).toHaveBeenCalledTimes(1);
      expect(audio.play).toHaveBeenCalledTimes(1);
    }
  });

  it('plays, pauses, resumes, and stops a selected soundboard track', () => {
    const service = new AudioService();
    const states: Array<{ soundId: string | null; isPlaying: boolean }> = [];
    service.soundboardState$.subscribe((state) => states.push(state));

    service.toggleSoundboard('theme');
    const theme = MockAudio.instances[0];
    service.toggleSoundboard('theme');
    service.toggleSoundboard('theme');
    service.stopSoundboard();

    expect(theme.src).toBe('/sounds/theme.mp3');
    expect(theme.play).toHaveBeenCalledTimes(2);
    expect(theme.pause).toHaveBeenCalledTimes(2);
    expect(theme.currentTime).toBe(0);
    expect(states.at(-1)).toEqual({ soundId: null, isPlaying: false });
  });

  it('keeps gameplay effects independent from manual soundboard playback', () => {
    const service = new AudioService();

    service.toggleSoundboard('theme');
    const theme = MockAudio.instances[0];
    service.play('reveal');
    const reveal = MockAudio.instances[1];

    expect(theme.pause).not.toHaveBeenCalled();
    expect(theme.play).toHaveBeenCalledTimes(1);
    expect(reveal.src).toBe('/sounds/good-answer.mp3');
    expect(reveal.play).toHaveBeenCalledTimes(1);
  });

  it('updates existing tracks and guards automatic cues with mute and volume', () => {
    const service = new AudioService();
    service.toggleSoundboard('theme');
    const theme = MockAudio.instances[0];

    service.toggleMuted();
    service.setVolume(0.2);
    service.play('strike');

    expect(theme.muted).toBeTrue();
    expect(theme.volume).toBe(0.2);
    expect(MockAudio.instances).toHaveSize(1);

    service.toggleMuted();
    service.setVolume(0);
    service.play('award');
    expect(MockAudio.instances).toHaveSize(1);
  });

  it('returns the soundboard to paused if media playback is rejected', async () => {
    MockAudio.playFactory = () => Promise.reject(new Error('Audio permission denied'));
    const service = new AudioService();
    let latest = { soundId: null as string | null, isPlaying: false };
    service.soundboardState$.subscribe((state) => (latest = state));

    expect(() => service.toggleSoundboard('theme')).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();

    expect(latest).toEqual({ soundId: 'theme', isPlaying: false });
  });

  it('marks a manually played track paused when it ends', () => {
    const service = new AudioService();
    let latest = { soundId: null as string | null, isPlaying: false };
    service.soundboardState$.subscribe((state) => (latest = state));

    service.toggleSoundboard('applause');
    MockAudio.instances[0].dispatch('ended');

    expect(latest).toEqual({ soundId: 'applause', isPlaying: false });
    expect(MockAudio.instances[0].currentTime).toBe(0);
  });

  it('retains the synthesized cue for the face-off buzzer', () => {
    const service = new AudioService();

    service.play('buzzer');

    const context = MockAudioContext.instances[0];
    expect(context.oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(220, 12);
    expect(context.gain.gain.setValueAtTime).toHaveBeenCalledWith(0.45 * 0.12, 12);
    expect(context.oscillator.start).toHaveBeenCalledWith(12);
    expect(context.oscillator.stop).toHaveBeenCalledWith(12.22);
  });

  it('waits for a suspended audio context before playing the face-off buzzer', async () => {
    MockAudioContext.state = 'suspended';
    const service = new AudioService();

    service.play('buzzer');

    const context = MockAudioContext.instances[0];
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(context.createOscillator).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(context.createOscillator).toHaveBeenCalledTimes(1);
  });
});

function restoreGlobal(name: 'Audio' | 'AudioContext', descriptor: PropertyDescriptor | undefined) {
  if (descriptor) {
    Object.defineProperty(globalThis, name, descriptor);
  } else {
    delete (globalThis as unknown as Record<string, unknown>)[name];
  }
}
