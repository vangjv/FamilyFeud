import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GamePhase } from '../models/game-phase';
import { GameState } from '../models/game-state';
import { AudioService } from './audio.service';
import { GameStateService } from './game-state.service';
import { HostRole, HostSessionService } from './host-session.service';
import { HostShortcutService, answersInBoardOrder } from './host-shortcut.service';

function makeState(phase: GamePhase, overrides: Record<string, unknown> = {}): GameState {
  const answers = [
    { id: 'low', text: 'Low', points: 5 },
    { id: 'top', text: 'Top', points: 40 },
    { id: 'mid', text: 'Mid', points: 20 },
  ];
  return {
    sessionId: 's',
    phase,
    teamA: { id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'a' },
    teamB: { id: 'B', name: 'Team B', totalScore: 0, buzzerKey: 'l' },
    currentRound: {
      question: { id: 'q', questionText: 'Q?', answers },
      answerStates: answers.map((answer) => ({ answerId: answer.id, revealed: false })),
      faceOff: null,
      buzzersOpen: false,
      decision: null,
      playingTeam: 'A',
      strikeCount: 0,
      faceOffMisses: 0,
      stealTeam: null,
      roundPoints: 0,
      multiplier: 1,
      isTiebreak: false,
      fromQueue: true,
      roundResult: null,
    },
    questionQueue: [],
    usedQuestionIds: [],
    roundNumber: 1,
    maxRounds: 3,
    roundLimit: 3,
    tiebreak: false,
    gameWinner: null,
    questionVisible: true,
    lastUpdated: 0,
    ...overrides,
  } as unknown as GameState;
}

describe('HostShortcutService', () => {
  let service: HostShortcutService;
  let state: ReturnType<typeof signal<GameState | null>>;
  let role: ReturnType<typeof signal<HostRole>>;
  let canUndo: ReturnType<typeof signal<boolean>>;
  let allRevealed: ReturnType<typeof signal<boolean>>;
  let game: jasmine.SpyObj<Pick<GameStateService, 'revealAnswer' | 'addStrike' | 'undo'>>;
  let audio: jasmine.SpyObj<Pick<AudioService, 'play'>>;

  const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };

  beforeEach(() => {
    state = signal<GameState | null>(makeState(GamePhase.PLAYING));
    role = signal<HostRole>('active');
    canUndo = signal(true);
    allRevealed = signal(false);
    game = jasmine.createSpyObj('GameStateService', ['revealAnswer', 'addStrike', 'undo']);
    game.revealAnswer.and.returnValue({ ok: true });
    game.addStrike.and.returnValue({ ok: true });
    game.undo.and.returnValue({ ok: true });
    audio = jasmine.createSpyObj('AudioService', ['play']);

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: GameStateService,
          useValue: Object.assign(game, { state, canUndo, allAnswersRevealed: allRevealed }),
        },
        { provide: HostSessionService, useValue: { hostRole: role } },
        { provide: AudioService, useValue: audio },
      ],
    });
    service = TestBed.inject(HostShortcutService);
    service.setEnabled(true);
  });

  afterEach(() => {
    service.ngOnDestroy();
    document.querySelectorAll('[data-shortcut-test]').forEach((element) => element.remove());
  });

  const attach = <T extends HTMLElement>(element: T): T => {
    element.setAttribute('data-shortcut-test', '');
    document.body.appendChild(element);
    return element;
  };

  it('orders answers like the board (highest points first)', () => {
    expect(answersInBoardOrder(state()!.currentRound).map((answer) => answer.id)).toEqual([
      'top',
      'mid',
      'low',
    ]);
    expect(answersInBoardOrder(null)).toEqual([]);
  });

  it('reveals the answer for a digit key in board order and plays the cue', () => {
    const event = press('2');
    expect(game.revealAnswer).toHaveBeenCalledOnceWith('mid');
    expect(audio.play).toHaveBeenCalledOnceWith('reveal');
    expect(event.defaultPrevented).toBeTrue();
  });

  it('ignores digits with no answer, already revealed answers and illegal phases', () => {
    press('4');
    expect(game.revealAnswer).not.toHaveBeenCalled();

    const round = state()!.currentRound!;
    state.set(
      makeState(GamePhase.PLAYING, {
        currentRound: {
          ...round,
          answerStates: round.answerStates.map((item) => ({ ...item, revealed: true })),
        },
      })
    );
    press('1');
    expect(game.revealAnswer).not.toHaveBeenCalled();

    for (const phase of [GamePhase.QUESTION_LOADED, GamePhase.FACE_OFF, GamePhase.STEAL]) {
      state.set(makeState(phase));
      press('1');
    }
    expect(game.revealAnswer).not.toHaveBeenCalled();
  });

  it('reveals in DECISION and ROUND_ENDED too', () => {
    state.set(makeState(GamePhase.DECISION));
    press('1');
    state.set(makeState(GamePhase.ROUND_ENDED));
    press('3');
    expect(game.revealAnswer.calls.allArgs()).toEqual([['top'], ['low']]);
  });

  it('adds a strike on S and X (any letter case)', () => {
    press('s');
    press('X');
    expect(game.addStrike).toHaveBeenCalledTimes(2);
    expect(audio.play).toHaveBeenCalledWith('strike');
  });

  it('does not strike at three strikes, when all answers are revealed, or outside play', () => {
    state.set(
      makeState(GamePhase.PLAYING, {
        currentRound: { ...state()!.currentRound!, strikeCount: 3 },
      })
    );
    press('s');
    state.set(makeState(GamePhase.PLAYING));
    allRevealed.set(true);
    press('s');
    allRevealed.set(false);
    for (const phase of [GamePhase.QUESTION_LOADED, GamePhase.STEAL, GamePhase.ROUND_ENDED]) {
      state.set(makeState(phase));
      press('s');
    }
    state.set(makeState(GamePhase.GAME_OVER, { currentRound: null }));
    press('s');
    expect(game.addStrike).not.toHaveBeenCalled();
  });

  it('records a face-off miss through addStrike during the face-off', () => {
    state.set(makeState(GamePhase.FACE_OFF));
    press('x');
    state.set(makeState(GamePhase.DECISION));
    press('s');
    expect(game.addStrike).toHaveBeenCalledTimes(2);
  });

  it('undoes on Z and Ctrl+Z, only when there is something to undo', () => {
    press('z');
    press('z', { ctrlKey: true });
    expect(game.undo).toHaveBeenCalledTimes(2);

    canUndo.set(false);
    press('z');
    expect(game.undo).toHaveBeenCalledTimes(2);
  });

  it('ignores every other modifier combination', () => {
    press('1', { ctrlKey: true });
    press('s', { ctrlKey: true });
    press('s', { altKey: true });
    press('s', { metaKey: true });
    press('S', { shiftKey: true });
    press('z', { ctrlKey: true, shiftKey: true });
    press('z', { metaKey: true });
    expect(game.revealAnswer).not.toHaveBeenCalled();
    expect(game.addStrike).not.toHaveBeenCalled();
    expect(game.undo).not.toHaveBeenCalled();
  });

  it('ignores auto-repeat', () => {
    press('s', { repeat: true });
    press('1', { repeat: true });
    press('z', { repeat: true });
    expect(game.addStrike).not.toHaveBeenCalled();
    expect(game.revealAnswer).not.toHaveBeenCalled();
    expect(game.undo).not.toHaveBeenCalled();
  });

  it('ignores keys typed into editable controls', () => {
    const input = attach(document.createElement('input'));
    const textarea = attach(document.createElement('textarea'));
    const select = attach(document.createElement('select'));
    const editable = attach(document.createElement('div'));
    editable.contentEditable = 'true';

    for (const target of [input, textarea, select, editable]) {
      press('1', {}, target);
      press('s', {}, target);
      press('z', { ctrlKey: true }, target);
    }
    expect(game.revealAnswer).not.toHaveBeenCalled();
    expect(game.addStrike).not.toHaveBeenCalled();
    expect(game.undo).not.toHaveBeenCalled();
  });

  it('still works when a button has focus, and never handles Space or Enter', () => {
    const button = attach(document.createElement('button'));
    press('s', {}, button);
    expect(game.addStrike).toHaveBeenCalledTimes(1);

    const space = press(' ', {}, button);
    const enter = press('Enter', {}, button);
    expect(space.defaultPrevented).toBeFalse();
    expect(enter.defaultPrevented).toBeFalse();
    expect(game.addStrike).toHaveBeenCalledTimes(1);
  });

  it('never fires for a key that is a buzzer key', () => {
    state.set(
      makeState(GamePhase.PLAYING, {
        teamA: { id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'S' },
        teamB: { id: 'B', name: 'Team B', totalScore: 0, buzzerKey: '1' },
      })
    );
    const strike = press('s');
    press('1');
    expect(strike.defaultPrevented).toBeFalse();
    expect(game.addStrike).not.toHaveBeenCalled();
    expect(game.revealAnswer).not.toHaveBeenCalled();
    expect(service.strikeKeys()).toEqual(['X']);
    expect(service.digitAvailable(1)).toBeFalse();
    expect(service.digitAvailable(2)).toBeTrue();

    press('x');
    press('2');
    expect(game.addStrike).toHaveBeenCalledTimes(1);
    expect(game.revealAnswer).toHaveBeenCalledOnceWith('mid');

    state.set(
      makeState(GamePhase.PLAYING, {
        teamA: { id: 'A', name: 'Team A', totalScore: 0, buzzerKey: 'z' },
      })
    );
    press('z');
    press('z', { ctrlKey: true });
    expect(game.undo).not.toHaveBeenCalled();
    expect(service.undoKeyAvailable()).toBeFalse();
  });

  it('does nothing while disabled, on standby, or while a modal dialog is open', () => {
    service.setEnabled(false);
    press('s');
    service.setEnabled(true);

    role.set('standby');
    press('s');
    role.set('pending');
    press('s');
    role.set('active');

    const dialog = attach(document.createElement('div'));
    dialog.setAttribute('aria-modal', 'true');
    press('s');
    expect(game.addStrike).not.toHaveBeenCalled();

    dialog.remove();
    press('s');
    expect(game.addStrike).toHaveBeenCalledTimes(1);
  });

  it('does not play a cue or swallow the key when the action is rejected', () => {
    game.addStrike.and.returnValue({ ok: false, error: 'debounced' });
    const event = press('s');
    expect(audio.play).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBeFalse();
  });

  it('stops listening when destroyed', () => {
    service.ngOnDestroy();
    press('s');
    expect(game.addStrike).not.toHaveBeenCalled();
  });
});
