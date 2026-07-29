import { AudioService } from './audio.service';

class MockAudioContext {
  static state: AudioContextState = 'running';
  static resumeFactory: () => Promise<void> = () => Promise.resolve();
  static instances: MockAudioContext[] = [];

  readonly currentTime = 12;
  readonly destination = {} as AudioDestinationNode;
  state = MockAudioContext.state;
  readonly resume = jasmine.createSpy('resume').and.callFake(
    () => MockAudioContext.resumeFactory(),
  );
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
  let originalAudioContext: PropertyDescriptor | undefined;

  beforeEach(() => {
    originalAudioContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
    MockAudioContext.state = 'running';
    MockAudioContext.resumeFactory = () => Promise.resolve();
    MockAudioContext.instances = [];
    Object.defineProperty(globalThis, 'AudioContext', {
      configurable: true,
      writable: true,
      value: MockAudioContext,
    });
  });

  afterEach(() => {
    if (originalAudioContext) {
      Object.defineProperty(globalThis, 'AudioContext', originalAudioContext);
    } else {
      delete (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    }
  });

  it('schedules a cue synchronously when the context is already running', () => {
    const service = new AudioService();

    service.play('reveal');

    const context = MockAudioContext.instances[0];
    expect(context.resume).not.toHaveBeenCalled();
    expect(context.oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(660, 12);
    expect(context.gain.gain.setValueAtTime).toHaveBeenCalledWith(0.45 * 0.12, 12);
    expect(context.oscillator.start).toHaveBeenCalledWith(12);
    expect(context.oscillator.stop).toHaveBeenCalledWith(12.16);
  });

  it('waits for a suspended context to resume before scheduling the cue', async () => {
    MockAudioContext.state = 'suspended';
    const service = new AudioService();

    service.play('buzzer');

    const context = MockAudioContext.instances[0];
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(context.createOscillator).not.toHaveBeenCalled();

    await Promise.resolve();

    expect(context.createOscillator).toHaveBeenCalledTimes(1);
    expect(context.oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(220, 12);
    expect(context.oscillator.start).toHaveBeenCalledWith(12);
  });

  it('swallows a resume rejection without scheduling or surfacing an unhandled rejection', async () => {
    MockAudioContext.state = 'suspended';
    MockAudioContext.resumeFactory = () => Promise.reject(new Error('Audio permission denied'));
    const service = new AudioService();

    expect(() => service.play('strike')).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();

    const context = MockAudioContext.instances[0];
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(context.createOscillator).not.toHaveBeenCalled();
  });

  it('preserves mute and volume guards', () => {
    const service = new AudioService();

    service.toggleMuted();
    service.play('award');
    expect(MockAudioContext.instances).toHaveSize(0);

    service.toggleMuted();
    service.setVolume(0);
    service.play('award');
    expect(MockAudioContext.instances).toHaveSize(0);
  });
});
