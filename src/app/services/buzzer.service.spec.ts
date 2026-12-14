import { BuzzerEvent } from '../models/buzzer-event';
import { BuzzerService } from './buzzer.service';

describe('BuzzerService', () => {
  let service: BuzzerService;
  let buzzes: BuzzerEvent[];

  const down = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };
  const up = (key: string, target: EventTarget = document.body) =>
    target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));

  beforeEach(() => {
    service = new BuzzerService();
    buzzes = [];
    service.buzzerPressed$.subscribe((buzz) => buzzes.push(buzz));
  });

  afterEach(() => service.ngOnDestroy());

  it('ignores keys while disarmed', () => {
    down('a');
    up('a');
    expect(buzzes).toEqual([]);
  });

  it('accepts only the first press, case-insensitively, then disarms', () => {
    expect(service.activateBuzzers('a', 'l')).toBeTrue();
    expect(service.isActive).toBeTrue();

    const event = down('L');
    down('a');

    expect(buzzes.length).toBe(1);
    expect(buzzes[0]).toEqual(jasmine.objectContaining({ teamId: 'B', keyPressed: 'L' }));
    expect(event.defaultPrevented).toBeTrue();
    expect(service.isActive).toBeFalse();
  });

  it('ignores presses from inputs, textareas, selects and contenteditable elements', () => {
    const elements: HTMLElement[] = [
      document.createElement('input'),
      document.createElement('textarea'),
      document.createElement('select'),
      Object.assign(document.createElement('div'), { contentEditable: 'true' }),
    ];
    elements.forEach((element) => document.body.appendChild(element));

    try {
      service.activateBuzzers('a', 'l');
      for (const element of elements) {
        const event = down('a', {}, element);
        up('a', element);
        expect(event.defaultPrevented).withContext(element.tagName).toBeFalse();
      }
      expect(buzzes).toEqual([]);
      expect(service.isActive).toBeTrue();

      const button = document.createElement('button');
      document.body.appendChild(button);
      elements.push(button);
      down('a', {}, button);
      expect(buzzes.length).toBe(1);
    } finally {
      elements.forEach((element) => element.remove());
    }
  });

  it('ignores auto-repeat events', () => {
    service.activateBuzzers('a', 'l');
    down('a', { repeat: true });
    expect(buzzes).toEqual([]);
    expect(service.isActive).toBeTrue();
  });

  it('requires a held key to be released before it can buzz again after a reset', () => {
    service.activateBuzzers('a', 'l');
    down('a'); // team A buzzes and keeps holding the key
    expect(buzzes.length).toBe(1);

    service.activateBuzzers('a', 'l'); // host resets
    down('a', { repeat: true }); // OS auto-repeat
    down('a'); // a second keydown without a keyup in between
    expect(buzzes.length).toBe(1);
    expect(service.isActive).toBeTrue();

    down('l'); // the other team is not blocked
    expect(buzzes.length).toBe(2);
    expect(buzzes[1].teamId).toBe('B');

    service.activateBuzzers('a', 'l');
    up('a');
    down('a');
    expect(buzzes.length).toBe(3);
    expect(buzzes[2].teamId).toBe('A');
  });

  it('treats a key pressed before arming as held until it is released', () => {
    down('a');
    service.activateBuzzers('a', 'l');
    down('a');
    expect(buzzes).toEqual([]);

    up('a');
    down('a');
    expect(buzzes.length).toBe(1);
  });

  it('forgets held keys when the window loses focus', () => {
    down('a');
    window.dispatchEvent(new Event('blur'));
    service.activateBuzzers('a', 'l');
    down('a');
    expect(buzzes.length).toBe(1);
  });

  it('ignores presses combined with Ctrl, Alt or Meta', () => {
    service.activateBuzzers('a', 'l');
    down('a', { ctrlKey: true });
    up('a');
    down('a', { altKey: true });
    up('a');
    down('a', { metaKey: true });
    up('a');
    expect(buzzes).toEqual([]);
  });

  it('switches to new keys while armed', () => {
    service.activateBuzzers('a', 'l');
    expect(service.updateKeys('q', 'p')).toBeTrue();

    down('a');
    up('a');
    expect(buzzes).toEqual([]);
    down('p');
    expect(buzzes[0].teamId).toBe('B');

    expect(service.updateKeys('z', 'x')).toBeFalse();
    expect(service.isActive).toBeFalse();
  });

  it('refuses to arm with reserved or identical keys', () => {
    spyOn(console, 'warn');
    for (const key of ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Enter', 'Escape', ' ', 'ArrowLeft', 'Backspace', 'F5', '']) {
      expect(service.isKeyValid(key)).withContext(`"${key}"`).toBeFalse();
      expect(service.activateBuzzers(key, 'l')).withContext(`"${key}"`).toBeFalse();
    }
    expect(service.activateBuzzers('a', 'A')).toBeFalse();
    expect(service.isActive).toBeFalse();

    for (const key of ['a', 'Z', '1', ';', '/']) {
      expect(service.isKeyValid(key)).withContext(`"${key}"`).toBeTrue();
    }
  });

  it('reports the armed state through isActive$', () => {
    const states: boolean[] = [];
    service.isActive$.subscribe((active) => states.push(active));

    service.activateBuzzers('a', 'l');
    service.deactivateBuzzers();
    service.deactivateBuzzers();

    expect(states).toEqual([false, true, false]);
  });
});
