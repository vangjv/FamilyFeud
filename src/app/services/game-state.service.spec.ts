import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GamePhase } from '../models/game-phase';
import { RoundPhase } from '../models/round-phase';
import { Question } from '../models/question';
import { AudioService } from './audio.service';
import { BuzzerService } from './buzzer.service';
import { GameStateService } from './game-state.service';
import { HostNotificationService } from './host-notification.service';
import { PersistenceService } from './persistence.service';
import { QuestionService } from './question.service';

const question = (id: string, text: string, answers: [string, number][]): Question => ({
  id,
  questionText: text,
  answers: answers.map(([answerText, points], index) => ({
    id: `${id}-a${index + 1}`,
    text: answerText,
    points,
  })),
  source: 'custom',
});

const QUESTIONS: Question[] = [
  question('q1', 'Name something a dog buries.', [
    ['Bone', 40],
    ['Toy', 30],
    ['Shoe', 20],
    ['Remote', 10],
  ]),
  question('q2', 'Name something found at a beach.', [
    ['Sand', 50],
    ['Shells', 25],
  ]),
  question('q3', 'Name something people bring to a picnic.', [
    ['Food', 60],
    ['Blanket', 15],
  ]),
  question('q4', 'Name a pizza topping.', [
    ['Cheese', 70],
    ['Pepperoni', 20],
  ]),
  question('q5', 'Name a board game.', [['Chess', 45]]),
];

describe('GameStateService', () => {
  let service: GameStateService;
  let buzzer: BuzzerService;
  let notifications: jasmine.SpyObj<HostNotificationService>;
  let audio: jasmine.SpyObj<AudioService>;

  const state = () => service.getCurrentState()!;
  const round = () => state().currentRound!;
  const revealed = () =>
    round()
      .answerStates.filter((answer) => answer.revealed)
      .map((answer) => answer.answerId);

  function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body): void {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    );
    target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
  }

  /** Loads a question and plays it to PLAYING with team A in control. */
  function startPlaying(questionId = 'q1'): void {
    expect(service.loadQuestion(questionId).ok).toBeTrue();
    expect(service.startFaceOff().ok).toBeTrue();
    expect(service.setFaceOffWinner('A').ok).toBeTrue();
    expect(service.recordDecision('PLAY').ok).toBeTrue();
  }

  /** Plays one whole round, revealing the top answer, awarding team A. Leaves ROUND_ENDED. */
  function playRound(questionId: string): void {
    startPlaying(questionId);
    expect(service.revealAnswer(`${questionId}-a1`).ok).toBeTrue();
    expect(service.awardPoints('A').ok).toBeTrue();
  }

  beforeEach(() => {
    localStorage.clear();
    notifications = jasmine.createSpyObj<HostNotificationService>('HostNotificationService', [
      'info',
      'warn',
      'error',
    ]);
    audio = jasmine.createSpyObj<AudioService>('AudioService', ['play']);

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: HostNotificationService, useValue: notifications },
        { provide: AudioService, useValue: audio },
        {
          provide: QuestionService,
          useValue: {
            getQuestionById: (id: string) => QUESTIONS.find((candidate) => candidate.id === id),
          },
        },
      ],
    });

    service = TestBed.inject(GameStateService);
    buzzer = TestBed.inject(BuzzerService);
    service.strikeDebounceMs = 0;
    service.initializeGame();
  });

  afterEach(() => {
    buzzer.deactivateBuzzers();
    buzzer.ngOnDestroy();
  });

  describe('question staging (D)', () => {
    it('loads every question hidden and separates "show question" from "open buzzers"', () => {
      service.loadQuestion('q1');
      expect(state().phase).toBe(GamePhase.QUESTION_LOADED);
      expect(state().questionVisible).toBeFalse();

      service.showQuestion();
      expect(state().questionVisible).toBeTrue();
      expect(state().phase).toBe(GamePhase.QUESTION_LOADED);
      expect(buzzer.isActive).toBeFalse();

      service.hideQuestion();
      service.startFaceOff();
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      expect(state().questionVisible).toBeTrue();
      expect(buzzer.isActive).toBeTrue();
    });

    it('keeps the question visible through Play/Pass and loads the next round hidden again', () => {
      startPlaying('q1');
      expect(state().questionVisible).toBeTrue();

      service.awardPoints();
      service.loadQuestion('q2');
      expect(state().questionVisible).toBeFalse();
    });

    it('exposes allAnswersRevealed and rejects a strike once every answer is up', () => {
      startPlaying('q2');
      expect(service.allAnswersRevealed()).toBeFalse();

      service.revealAnswer('q2-a1');
      service.revealAnswer('q2-a2');
      expect(service.allAnswersRevealed()).toBeTrue();

      const result = service.addStrike();
      expect(result.ok).toBeFalse();
      expect(round().strikeCount).toBe(0);
      expect(state().phase).toBe(GamePhase.PLAYING);
    });
  });

  describe('queue reordering', () => {
    it('moves a queued question, clamps the index and is not an undo step', () => {
      service.addToQueue('q1');
      service.addToQueue('q2');
      service.addToQueue('q3');

      expect(service.moveInQueue('q3', 0).ok).toBeTrue();
      expect(state().questionQueue).toEqual(['q3', 'q1', 'q2']);

      expect(service.moveInQueue('q3', 1).ok).toBeTrue();
      expect(state().questionQueue).toEqual(['q1', 'q3', 'q2']);

      // Out-of-range targets clamp to the ends of the queue.
      expect(service.moveInQueue('q1', 99).ok).toBeTrue();
      expect(state().questionQueue).toEqual(['q3', 'q2', 'q1']);
      expect(service.moveInQueue('q1', -5).ok).toBeTrue();
      expect(state().questionQueue).toEqual(['q1', 'q3', 'q2']);

      // Moving onto its own position is a successful no-op.
      expect(service.moveInQueue('q1', 0).ok).toBeTrue();
      expect(state().questionQueue).toEqual(['q1', 'q3', 'q2']);

      expect(service.canUndo()).toBeFalse();
    });

    it('rejects a question that is not queued and a non-integer index', () => {
      service.addToQueue('q1');
      service.addToQueue('q2');

      expect(service.moveInQueue('q5', 0).ok).toBeFalse();
      expect(service.moveInQueue('q1', 0.5).ok).toBeFalse();
      expect(service.moveInQueue('q1', Number.NaN).ok).toBeFalse();
      expect(state().questionQueue).toEqual(['q1', 'q2']);
    });
  });

  describe('phase guards (J)', () => {
    it('rejects face-off actions outside their phases without throwing', () => {
      expect(service.startFaceOff().ok).toBeFalse();
      expect(service.resetBuzzers().ok).toBeFalse();
      expect(service.recordDecision('PLAY').ok).toBeFalse();

      service.loadQuestion('q1');
      expect(service.recordDecision('PLAY').ok).toBeFalse();
      expect(service.resetBuzzers().ok).toBeFalse();
      expect(state().phase).toBe(GamePhase.QUESTION_LOADED);

      startPlayingFromLoaded();
      expect(service.startFaceOff().ok).toBeFalse();
      expect(service.resetBuzzers().ok).toBeFalse();
      expect(service.recordDecision('PASS').ok).toBeFalse();
      expect(state().phase).toBe(GamePhase.PLAYING);
      expect(round().playingTeam).toBe('A');
    });

    function startPlayingFromLoaded(): void {
      service.startFaceOff();
      service.setFaceOffWinner('A');
      service.recordDecision('PLAY');
    }

    it('keeps answers blocked until the face-off has a winner', () => {
      service.loadQuestion('q1');
      service.startFaceOff();

      expect(service.revealAnswer('q1-a1').ok).toBeFalse();
      expect(revealed()).toEqual([]);

      service.setFaceOffWinner('A');
      expect(service.revealAnswer('q1-a1').ok).toBeTrue();
      expect(round().roundPoints).toBe(40);
      expect(round().answerStates[0].revealedAt).toEqual(jasmine.any(Number));
    });

    it('treats a double click on reveal, award and steal as a no-op with a notification', () => {
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      expect(service.revealAnswer('q1-a1').ok).toBeFalse();
      expect(round().roundPoints).toBe(40);

      service.awardPoints('A');
      expect(service.awardPoints('A').ok).toBeFalse();
      expect(service.resolveSteal(true).ok).toBeFalse();
      expect(state().teamA.totalScore).toBe(40);
      expect(notifications.info).toHaveBeenCalled();
    });

    it('ignores a second strike inside the debounce window', () => {
      service.strikeDebounceMs = 400;
      startPlaying('q1');

      expect(service.addStrike().ok).toBeTrue();
      expect(service.addStrike().ok).toBeFalse();
      expect(round().strikeCount).toBe(1);

      jasmine.clock().install();
      try {
        jasmine.clock().mockDate(new Date(Date.now() + 500));
        expect(service.addStrike().ok).toBeTrue();
        expect(round().strikeCount).toBe(2);
      } finally {
        jasmine.clock().uninstall();
      }
    });

    it('only awards the playing team during play', () => {
      startPlaying('q1');
      service.revealAnswer('q1-a1');

      expect(service.awardPoints('B').ok).toBeFalse();
      expect(state().phase).toBe(GamePhase.PLAYING);
      expect(state().teamB.totalScore).toBe(0);
    });
  });

  describe('undo (A)', () => {
    it('reports whether there is something to undo and what it is', () => {
      expect(service.canUndo()).toBeFalse();
      expect(service.undoLabel()).toBeNull();
      expect(service.undo().ok).toBeFalse();

      startPlaying('q1');
      service.revealAnswer('q1-a1');
      expect(service.canUndo()).toBeTrue();
      expect(service.undoLabel()).toBe('Reveal: Bone');

      const labels: (string | null)[] = [];
      const flags: boolean[] = [];
      service.undoLabel$.subscribe((label) => labels.push(label));
      service.canUndo$.subscribe((canUndo) => flags.push(canUndo));
      expect(labels).toEqual(['Reveal: Bone']);
      expect(flags).toEqual([true]);
    });

    it('undoes a reveal, a strike and the third strike', () => {
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      service.revealAnswer('q1-a2');
      service.undo();
      expect(revealed()).toEqual(['q1-a1']);
      expect(round().roundPoints).toBe(40);

      service.addStrike();
      service.addStrike();
      service.addStrike();
      expect(state().phase).toBe(GamePhase.STEAL);
      expect(service.undoLabel()).toBe('Strike 3');

      service.undo();
      expect(state().phase).toBe(GamePhase.PLAYING);
      expect(round().strikeCount).toBe(2);
      expect(round().stealTeam).toBeNull();
    });

    it('undoes an award and a steal resolution, restoring scores and the open round', () => {
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      service.awardPoints('A');
      expect(state().teamA.totalScore).toBe(40);
      expect(state().usedQuestionIds).toEqual(['q1']);

      service.undo();
      expect(state().phase).toBe(GamePhase.PLAYING);
      expect(state().teamA.totalScore).toBe(0);
      expect(state().usedQuestionIds).toEqual([]);
      expect(round().roundResult).toBeNull();
      expect(round().roundPoints).toBe(40);

      service.addStrike();
      service.addStrike();
      service.addStrike();
      service.resolveSteal(true);
      expect(state().teamB.totalScore).toBe(40);
      service.undo();
      expect(state().phase).toBe(GamePhase.STEAL);
      expect(state().teamB.totalScore).toBe(0);
    });

    it('undoes Play/Pass, a buzz, a load from the queue and a round advance', () => {
      service.addToQueue('q1');
      service.addToQueue('q2');
      service.loadNextFromQueue();
      expect(state().questionQueue).toEqual(['q2']);
      expect(state().roundNumber).toBe(1);

      service.startFaceOff();
      service.recordFaceOffWinner('B', Date.now(), 'l');
      service.recordDecision('PASS');
      expect(round().playingTeam).toBe('A');

      service.undo(); // Pass
      expect(state().phase).toBe(GamePhase.DECISION);
      expect(round().playingTeam).toBeNull();
      expect(round().decision).toBeNull();

      service.undo(); // Buzz
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      expect(round().faceOff).toBeNull();

      service.undo(); // Open buzzers
      expect(state().phase).toBe(GamePhase.QUESTION_LOADED);

      service.undo(); // Load
      expect(state().phase).toBe(GamePhase.SETUP);
      expect(state().currentRound).toBeNull();
      expect(state().roundNumber).toBe(0);
      expect(state().questionQueue).toEqual(['q1', 'q2']);
      expect(service.canUndo()).toBeFalse();
    });

    it('undoing a load keeps queue edits made after it', () => {
      service.addToQueue('q1');
      service.loadNextFromQueue();
      service.addToQueue('q3');

      service.undo();
      expect(state().questionQueue).toEqual(['q1', 'q3']);
    });

    it('leaves buzzers disarmed after undoing into a face-off, and lets the host re-open them', () => {
      service.loadQuestion('q1');
      service.startFaceOff();
      press('a');
      expect(state().phase).toBe(GamePhase.DECISION);

      service.undo();
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      expect(buzzer.isActive).toBeFalse();

      press('a');
      expect(state().phase).toBe(GamePhase.FACE_OFF);

      expect(service.startFaceOff().ok).toBeTrue();
      expect(buzzer.isActive).toBeTrue();
      press('l');
      expect(round().faceOff?.winner).toBe('B');
    });

    it('does not undo team renames, keys or settings', () => {
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      service.updateTeamName('A', 'Hendersons');
      service.updateBuzzerKey('B', 'p');
      service.setMaxRounds(5);
      service.updateBoardSettings({ ...state().boardSettings, largeTextMode: true });

      service.undo();
      expect(revealed()).toEqual([]);
      expect(state().teamA.name).toBe('Hendersons');
      expect(state().teamB.buzzerKey).toBe('p');
      expect(state().maxRounds).toBe(5);
      expect(state().roundLimit).toBe(5);
      expect(state().boardSettings.largeTextMode).toBeTrue();
    });

    it('undoes score overrides and adjustments', () => {
      service.updateTeamScore('A', 120);
      service.adjustScore('A', 5);
      expect(state().teamA.totalScore).toBe(125);
      service.undo();
      expect(state().teamA.totalScore).toBe(120);
      service.undo();
      expect(state().teamA.totalScore).toBe(0);
    });

    it('keeps at most 50 steps', () => {
      for (let step = 0; step < 60; step++) {
        service.adjustScore('A', 1);
      }
      expect(service.getHistory().length).toBe(50);
      for (let step = 0; step < 50; step++) {
        expect(service.undo().ok).toBeTrue();
      }
      expect(service.undo().ok).toBeFalse();
      expect(state().teamA.totalScore).toBe(10);
    });
  });

  describe('granular corrections (B)', () => {
    it('hideAnswer un-reveals and subtracts from the bank while the round is live', () => {
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      service.revealAnswer('q1-a3');
      expect(round().roundPoints).toBe(60);

      expect(service.hideAnswer('q1-a1').ok).toBeTrue();
      expect(revealed()).toEqual(['q1-a3']);
      expect(round().roundPoints).toBe(20);
      expect(service.hideAnswer('q1-a1').ok).toBeFalse();
    });

    it('hideAnswer in a scored round only hides', () => {
      playRound('q1');
      expect(state().teamA.totalScore).toBe(40);

      expect(service.hideAnswer('q1-a1').ok).toBeTrue();
      expect(revealed()).toEqual([]);
      expect(round().roundPoints).toBe(40);
      expect(state().teamA.totalScore).toBe(40);
    });

    it('removeStrike removes one strike and cancels a steal', () => {
      startPlaying('q1');
      expect(service.removeStrike().ok).toBeFalse();

      service.addStrike();
      service.addStrike();
      service.removeStrike();
      expect(round().strikeCount).toBe(1);

      service.addStrike();
      service.addStrike();
      expect(state().phase).toBe(GamePhase.STEAL);
      expect(round().stealTeam).toBe('B');

      expect(service.removeStrike().ok).toBeTrue();
      expect(state().phase).toBe(GamePhase.PLAYING);
      expect(round().phase).toBe(RoundPhase.PLAYING);
      expect(round().strikeCount).toBe(2);
      expect(round().stealTeam).toBeNull();
    });

    it('switchPlayingTeam works in DECISION, PLAYING and STEAL but not once scored', () => {
      service.loadQuestion('q1');
      service.startFaceOff();
      expect(service.switchPlayingTeam().ok).toBeFalse();

      service.setFaceOffWinner('A');
      service.switchPlayingTeam();
      expect(state().phase).toBe(GamePhase.DECISION);
      expect(round().faceOff?.winner).toBe('B');

      service.recordDecision('PLAY');
      expect(round().playingTeam).toBe('B');
      service.switchPlayingTeam();
      expect(round().playingTeam).toBe('A');
      expect(round().decision).toBe('PASS');

      service.addStrike();
      service.addStrike();
      service.addStrike();
      expect(round().stealTeam).toBe('B');
      service.switchPlayingTeam();
      expect(round().playingTeam).toBe('B');
      expect(round().stealTeam).toBe('A');
      expect(round().strikeCount).toBe(3);

      service.resolveSteal(false);
      expect(state().teamB.totalScore).toBe(0);
      expect(round().roundResult?.teamId).toBe('B');
      expect(service.switchPlayingTeam().ok).toBeFalse();
    });

    it('setFaceOffWinner gives control without a key press and disarms the buzzers', () => {
      service.loadQuestion('q1');
      expect(service.setFaceOffWinner('B').ok).toBeTrue();
      expect(state().phase).toBe(GamePhase.DECISION);
      expect(round().faceOff).toEqual(
        jasmine.objectContaining({ winner: 'B', keyPressed: 'manual' })
      );
      expect(state().questionVisible).toBeTrue();

      service.resetBuzzers();
      expect(buzzer.isActive).toBeTrue();
      service.setFaceOffWinner('A');
      expect(buzzer.isActive).toBeFalse();
      expect(round().faceOff?.winner).toBe('A');

      service.recordDecision('PLAY');
      expect(service.setFaceOffWinner('B').ok).toBeFalse();
      expect(round().playingTeam).toBe('A');
    });

    it('a strike during the face-off is a separate miss that never counts toward three', () => {
      service.loadQuestion('q1');
      expect(service.addFaceOffMiss().ok).toBeFalse();

      service.startFaceOff();
      expect(service.addStrike().ok).toBeTrue();
      service.setFaceOffWinner('A');
      expect(service.addFaceOffMiss().ok).toBeTrue();

      expect(round().faceOffMisses).toBe(2);
      expect(round().strikeCount).toBe(0);
      expect(state().phase).toBe(GamePhase.DECISION);

      service.recordDecision('PLAY');
      service.addStrike();
      expect(round().strikeCount).toBe(1);
      expect(round().faceOffMisses).toBe(2);
    });

    it('discardQuestion abandons the question without consuming the round or multiplier', () => {
      service.addToQueue('q2');
      playRound('q1');
      service.loadNextFromQueue();
      expect(state().roundNumber).toBe(2);
      expect(round().multiplier).toBe(2);
      service.startFaceOff();
      service.setFaceOffWinner('A');
      service.recordDecision('PLAY');
      service.revealAnswer('q2-a1');

      expect(service.discardQuestion().ok).toBeTrue();
      expect(state().currentRound).toBeNull();
      expect(state().phase).toBe(GamePhase.BETWEEN_ROUNDS);
      expect(state().roundNumber).toBe(1);
      expect(state().questionQueue).toEqual(['q2']);
      expect(state().usedQuestionIds).toEqual(['q1']);
      expect(state().teamA.totalScore).toBe(40);

      service.loadQuestion('q3');
      expect(state().roundNumber).toBe(2);
      expect(round().multiplier).toBe(2);
      expect(state().questionQueue).toEqual(['q2']);
    });

    it('discarding the first question returns to SETUP and a library question is not queued', () => {
      service.loadQuestion('q1');
      service.discardQuestion();
      expect(state().phase).toBe(GamePhase.SETUP);
      expect(state().roundNumber).toBe(0);
      expect(state().questionQueue).toEqual([]);

      playRound('q1');
      expect(service.discardQuestion().ok).toBeFalse();
    });

    it('adjustScore adds a signed whole-number delta within range', () => {
      expect(service.adjustScore('A', 10).ok).toBeTrue();
      expect(service.adjustScore('A', -3).ok).toBeTrue();
      expect(state().teamA.totalScore).toBe(7);

      expect(service.adjustScore('A', -8).ok).toBeFalse();
      expect(service.adjustScore('A', 1.5).ok).toBeFalse();
      expect(service.adjustScore('A', 0).ok).toBeFalse();
      expect(service.adjustScore('A', 100000).ok).toBeFalse();
      expect(state().teamA.totalScore).toBe(7);
    });
  });

  describe('round-over state (C)', () => {
    it('keeps the round with a roundResult after awarding', () => {
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      service.addStrike();
      service.awardPoints('A');

      expect(state().phase).toBe(GamePhase.ROUND_ENDED);
      expect(round().phase).toBe(RoundPhase.ENDED);
      expect(round().question.id).toBe('q1');
      expect(round().strikeCount).toBe(1);
      expect(round().roundResult).toEqual({
        teamId: 'A',
        basePoints: 40,
        multiplier: 1,
        points: 40,
        viaSteal: null,
      });
      expect(state().gameWinner).toBeNull();
    });

    it('reveals are non-scoring once the round has ended', () => {
      playRound('q1');

      expect(service.revealAnswer('q1-a2').ok).toBeTrue();
      expect(revealed()).toEqual(['q1-a1', 'q1-a2']);
      expect(round().roundPoints).toBe(40);
      expect(state().teamA.totalScore).toBe(40);

      expect(service.revealAllAnswers().ok).toBeTrue();
      expect(service.allAnswersRevealed()).toBeTrue();
      expect(round().roundPoints).toBe(40);
      expect(state().teamA.totalScore).toBe(40);
      expect(state().teamB.totalScore).toBe(0);
      expect(service.revealAllAnswers().ok).toBeFalse();
    });

    it('revealAllAnswers is rejected while the round is live', () => {
      startPlaying('q1');
      expect(service.revealAllAnswers().ok).toBeFalse();
      expect(revealed()).toEqual([]);
    });

    it('records stolen and defended steals with the multiplier', () => {
      playRound('q5');
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      service.addStrike();
      service.addStrike();
      service.addStrike();

      service.resolveSteal(true);
      expect(round().roundResult).toEqual({
        teamId: 'B',
        basePoints: 40,
        multiplier: 2,
        points: 80,
        viaSteal: 'stolen',
      });
      expect(state().teamB.totalScore).toBe(80);

      service.undo();
      service.resolveSteal(false);
      expect(round().roundResult).toEqual(
        jasmine.objectContaining({ teamId: 'A', points: 80, viaSteal: 'defended' })
      );
      expect(state().teamA.totalScore).toBe(45 + 80);
      expect(state().teamB.totalScore).toBe(0);
    });

    it('resolveStealWithAnswer reveals the answer, banks it and awards the stealing team', () => {
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      service.addStrike();
      service.addStrike();
      service.addStrike();

      expect(service.revealAnswer('q1-a2').ok).toBeFalse();
      expect(service.resolveStealWithAnswer('q1-a1').ok).toBeFalse();
      expect(service.resolveStealWithAnswer('q1-a2').ok).toBeTrue();

      expect(state().phase).toBe(GamePhase.ROUND_ENDED);
      expect(revealed()).toEqual(['q1-a1', 'q1-a2']);
      expect(round().roundResult).toEqual({
        teamId: 'B',
        basePoints: 70,
        multiplier: 1,
        points: 70,
        viaSteal: 'stolen',
      });
      expect(state().teamB.totalScore).toBe(70);
      expect(state().teamA.totalScore).toBe(0);

      service.undo();
      expect(state().phase).toBe(GamePhase.STEAL);
      expect(revealed()).toEqual(['q1-a1']);
      expect(state().teamB.totalScore).toBe(0);
    });

    it('leaves the round-over state by loading the next question or clearRound', () => {
      playRound('q1');
      expect(service.canLoadQuestion()).toBeTrue();
      service.loadQuestion('q2');
      expect(state().phase).toBe(GamePhase.QUESTION_LOADED);
      expect(round().question.id).toBe('q2');
      expect(state().roundNumber).toBe(2);

      service.startFaceOff();
      service.setFaceOffWinner('A');
      service.recordDecision('PLAY');
      service.awardPoints();
      expect(service.clearRound().ok).toBeTrue();
      expect(state().phase).toBe(GamePhase.BETWEEN_ROUNDS);
      expect(state().currentRound).toBeNull();
      expect(service.clearRound().ok).toBeFalse();
    });

    it('passes through ROUND_ENDED after the final round, then finishGame ends the game', () => {
      playRound('q1');
      playRound('q2');
      playRound('q3');

      expect(state().phase).toBe(GamePhase.ROUND_ENDED);
      expect(state().gameWinner).toBeNull();
      expect(service.isFinalRound()).toBeTrue();
      expect(service.canFinishGame()).toBeTrue();
      expect(service.canLoadQuestion()).toBeFalse();
      expect(service.revealAnswer('q3-a2').ok).toBeTrue();

      expect(service.finishGame().ok).toBeTrue();
      expect(state().phase).toBe(GamePhase.GAME_OVER);
      expect(state().gameWinner).toBe('A');
      expect(state().currentRound).toBeNull();
      // 40×1 + 50×2 + 60×3
      expect(state().teamA.totalScore).toBe(320);
    });

    it('finishes the game automatically when loading is impossible', () => {
      playRound('q1');
      playRound('q2');
      playRound('q3');
      service.addToQueue('q4');

      const result = service.loadNextFromQueue();
      expect(result.ok).toBeFalse();
      expect(state().phase).toBe(GamePhase.GAME_OVER);
      expect(state().questionQueue).toEqual(['q4']);

      expect(service.loadQuestion('q4').ok).toBeFalse();
      expect(state().phase).toBe(GamePhase.GAME_OVER);

      service.undo();
      expect(state().phase).toBe(GamePhase.ROUND_ENDED);
      service.clearRound();
      expect(state().phase).toBe(GamePhase.GAME_OVER);
    });

    it('finishGame is rejected while rounds remain', () => {
      playRound('q1');
      expect(service.finishGame().ok).toBeFalse();
      expect(state().phase).toBe(GamePhase.ROUND_ENDED);
    });

    it('preserves the queue when an active round rejects loading', () => {
      service.loadQuestion('q1');
      service.addToQueue('q2');

      expect(service.loadNextFromQueue().ok).toBeFalse();
      expect(state().questionQueue).toEqual(['q2']);
      expect(round().question.id).toBe('q1');
    });
  });

  describe('game lifecycle (E)', () => {
    it('setMaxRounds accepts whole numbers 1–10 and caps the multiplier at ×3', () => {
      expect(state().maxRounds).toBe(3);
      for (const invalid of [0, 11, 2.5, NaN]) {
        expect(service.setMaxRounds(invalid).ok).toBeFalse();
      }
      expect(service.setMaxRounds(5).ok).toBeTrue();
      expect(state().maxRounds).toBe(5);
      expect(state().roundLimit).toBe(5);

      const multipliers: number[] = [];
      for (const id of ['q1', 'q2', 'q3', 'q4', 'q5']) {
        service.loadQuestion(id);
        multipliers.push(round().multiplier);
        service.startFaceOff();
        service.setFaceOffWinner('A');
        service.recordDecision('PLAY');
        service.awardPoints();
      }
      expect(multipliers).toEqual([1, 2, 3, 3, 3]);
      expect(service.isFinalRound()).toBeTrue();
    });

    it('setMaxRounds cannot go below the rounds already played and a 1-round game works', () => {
      playRound('q1');
      playRound('q2');
      expect(service.setMaxRounds(1).ok).toBeFalse();
      expect(service.setMaxRounds(2).ok).toBeTrue();
      expect(service.isFinalRound()).toBeTrue();
      service.finishGame();
      expect(state().phase).toBe(GamePhase.GAME_OVER);
      expect(service.setMaxRounds(4).ok).toBeFalse();
    });

    it('newGame keeps teams, keys, settings and queue but zeroes the game', () => {
      service.updateTeamName('A', 'Hendersons');
      service.updateBuzzerKey('A', 'q');
      service.setMaxRounds(2);
      service.updateBoardSettings({ ...state().boardSettings, highContrastMode: true });
      service.addToQueue('q4');
      playRound('q1');
      const previousSession = state().sessionId;

      expect(service.newGame({ keepTeams: true }).ok).toBeTrue();
      expect(state().sessionId).not.toBe(previousSession);
      expect(state().phase).toBe(GamePhase.SETUP);
      expect(state().teamA).toEqual({ id: 'A', name: 'Hendersons', totalScore: 0, buzzerKey: 'q' });
      expect(state().roundNumber).toBe(0);
      expect(state().currentRound).toBeNull();
      expect(state().usedQuestionIds).toEqual([]);
      expect(state().gameWinner).toBeNull();
      expect(state().maxRounds).toBe(2);
      expect(state().boardSettings.highContrastMode).toBeTrue();
      expect(state().questionQueue).toEqual(['q4']);
      expect(service.canUndo()).toBeFalse();

      service.newGame({ keepTeams: false, keepQueue: false });
      expect(state().teamA.name).toBe('Team A');
      expect(state().teamA.buzzerKey).toBe('a');
      expect(state().questionQueue).toEqual([]);
      expect(state().maxRounds).toBe(2);
    });

    it('offers exactly one sudden-death round at ×1 on a draw, repeatable while tied', () => {
      service.setMaxRounds(1);
      service.loadQuestion('q1');
      service.startFaceOff();
      service.setFaceOffWinner('A');
      service.recordDecision('PLAY');
      service.awardPoints(); // 0 points: 0–0

      expect(service.canStartTiebreak()).toBeTrue();
      service.finishGame();
      expect(state().gameWinner).toBe('DRAW');
      expect(service.canStartTiebreak()).toBeTrue();

      expect(service.startTiebreak().ok).toBeTrue();
      expect(state().phase).toBe(GamePhase.BETWEEN_ROUNDS);
      expect(state().gameWinner).toBeNull();
      expect(state().tiebreak).toBeTrue();
      expect(state().roundLimit).toBe(2);
      expect(service.setMaxRounds(6).ok).toBeFalse();

      service.loadQuestion('q2');
      expect(round().isTiebreak).toBeTrue();
      expect(round().multiplier).toBe(1);
      service.startFaceOff();
      service.setFaceOffWinner('A');
      service.recordDecision('PLAY');
      service.awardPoints(); // still 0–0

      expect(service.canLoadQuestion()).toBeFalse();
      expect(service.canStartTiebreak()).toBeTrue();
      service.startTiebreak();
      expect(state().roundLimit).toBe(3);

      service.loadQuestion('q3');
      expect(round().multiplier).toBe(1);
      service.startFaceOff();
      service.setFaceOffWinner('B');
      service.recordDecision('PLAY');
      service.revealAnswer('q3-a1');
      service.awardPoints();

      expect(service.canStartTiebreak()).toBeFalse();
      expect(service.startTiebreak().ok).toBeFalse();
      service.finishGame();
      expect(state().gameWinner).toBe('B');
    });

    it('endGameNow finishes early with the current leader and abandons an open round', () => {
      playRound('q1');
      service.loadQuestion('q2');
      service.startFaceOff();
      service.setFaceOffWinner('B');
      service.recordDecision('PLAY');
      service.revealAnswer('q2-a1');

      expect(service.endGameNow().ok).toBeTrue();
      expect(state().phase).toBe(GamePhase.GAME_OVER);
      expect(state().gameWinner).toBe('A');
      expect(state().teamB.totalScore).toBe(0);
      expect(state().currentRound).toBeNull();
      expect(service.endGameNow().ok).toBeFalse();
    });

    it('recomputes the winner after final-score corrections', () => {
      playRound('q1');
      service.endGameNow();
      expect(state().gameWinner).toBe('A');

      service.updateTeamScore('B', 75);
      expect(state().gameWinner).toBe('B');
      service.updateTeamScore('A', 75);
      expect(state().gameWinner).toBe('DRAW');
    });

    it('tracks used and queued questions and removes a loaded library question from the queue', () => {
      service.addToQueue('q1');
      service.addToQueue('q2');
      expect([...service.queuedQuestionIds()]).toEqual(['q1', 'q2']);
      expect(service.addToQueue('q1').ok).toBeFalse();

      service.loadQuestion('q2');
      expect(state().questionQueue).toEqual(['q1']);
      expect([...service.usedQuestionIds()]).toEqual([]);

      service.startFaceOff();
      service.setFaceOffWinner('A');
      service.recordDecision('PLAY');
      service.awardPoints();
      expect([...service.usedQuestionIds()]).toEqual(['q2']);
    });
  });

  describe('persistence (F)', () => {
    it('round-trips the game and its undo history through localStorage', () => {
      const persistence = TestBed.inject(PersistenceService);
      service.updateTeamName('B', 'Nakamura');
      service.addToQueue('q3');
      startPlaying('q1');
      service.revealAnswer('q1-a1');
      service.addStrike();

      expect(persistence.saveGame(state(), service.getHistory())).toBeTrue();
      const saved = persistence.loadGame()!;
      const expected = JSON.parse(JSON.stringify(state()));

      service.initializeGame();
      expect(state().currentRound).toBeNull();

      service.restore(saved);
      expect({ ...state(), lastUpdated: 0 }).toEqual({ ...expected, lastUpdated: 0 });
      expect(state().teamB.name).toBe('Nakamura');
      expect(round().strikeCount).toBe(1);
      expect(state().questionQueue).toEqual(['q3']);

      expect(service.undoLabel()).toBe('Strike 1');
      service.undo();
      expect(round().strikeCount).toBe(0);
    });

    it('restores a face-off with the buzzers disarmed', () => {
      const persistence = TestBed.inject(PersistenceService);
      service.loadQuestion('q1');
      service.startFaceOff();
      persistence.saveGame(state(), service.getHistory());

      service.restore(persistence.loadGame()!);
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      expect(buzzer.isActive).toBeFalse();
      expect(service.startFaceOff().ok).toBeTrue();
      expect(buzzer.isActive).toBeTrue();
    });

    it('ignores missing, corrupt and wrong-version saves and can clear saved data', () => {
      const persistence = TestBed.inject(PersistenceService);
      expect(persistence.loadGame()).toBeNull();

      localStorage.setItem('familyFeud.v1.game', '{not json');
      expect(persistence.loadGame()).toBeNull();

      localStorage.setItem('familyFeud.v1.game', JSON.stringify({ version: 99, state: state() }));
      expect(persistence.loadGame()).toBeNull();

      persistence.saveGame(state(), []);
      persistence.saveAudio({ muted: true, volume: 0.2 });
      expect(persistence.loadGame()).not.toBeNull();
      expect(persistence.loadAudio()).toEqual({ muted: true, volume: 0.2 });

      persistence.clearAll();
      expect(persistence.loadGame()).toBeNull();
      expect(persistence.loadAudio()).toBeNull();
    });

    it('fills in fields missing from an older save and drops unknown queue ids', () => {
      const legacy = JSON.parse(JSON.stringify(state()));
      delete legacy.usedQuestionIds;
      delete legacy.roundLimit;
      delete legacy.tiebreak;
      legacy.questionQueue = ['q1', 'gone'];

      service.restore({ state: legacy });
      expect(state().usedQuestionIds).toEqual([]);
      expect(state().roundLimit).toBe(3);
      expect(state().tiebreak).toBeFalse();
      expect(state().questionQueue).toEqual(['q1']);
    });
  });

  describe('buzzers through the root service (H)', () => {
    it('records a buzz with no component subscribed and plays the cue', () => {
      service.loadQuestion('q1');
      service.startFaceOff();

      press('l');
      expect(state().phase).toBe(GamePhase.DECISION);
      expect(round().faceOff?.winner).toBe('B');
      expect(audio.play).toHaveBeenCalledWith('buzzer');

      press('a');
      expect(round().faceOff?.winner).toBe('B');
    });

    it('does not buzz while the host types in an input during an armed face-off', () => {
      const input = document.createElement('input');
      document.body.appendChild(input);
      try {
        service.loadQuestion('q1');
        service.startFaceOff();

        press('a', {}, input);
        expect(state().phase).toBe(GamePhase.FACE_OFF);
        expect(buzzer.isActive).toBeTrue();

        press('a');
        expect(round().faceOff?.winner).toBe('A');
      } finally {
        input.remove();
      }
    });

    it('keeps round.buzzersOpen in step with the armed state through every transition', () => {
      const persistence = TestBed.inject(PersistenceService);
      const emitted: (boolean | undefined)[] = [];
      const subscription = service.gameState$.subscribe((value) =>
        emitted.push(value?.currentRound?.buzzersOpen)
      );

      service.loadQuestion('q1');
      expect(round().buzzersOpen).toBeFalse();

      service.startFaceOff();
      expect(round().buzzersOpen).toBeTrue();
      // The FACE_OFF snapshot is emitted already open: the board never sees a closed frame.
      expect(emitted.at(-1)).toBeTrue();
      expect(emitted.filter((value) => value === true).length).toBe(1);

      // A buzz closes them; undoing the buzz returns to FACE_OFF with them still closed.
      press('a');
      expect(state().phase).toBe(GamePhase.DECISION);
      expect(round().buzzersOpen).toBeFalse();
      service.undo();
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      expect(buzzer.isActive).toBeFalse();
      expect(round().buzzersOpen).toBeFalse();

      // Re-opening is not an undo step but still flips the synced flag.
      const steps = service.getHistory().length;
      expect(service.startFaceOff().ok).toBeTrue();
      expect(round().buzzersOpen).toBeTrue();
      expect(service.getHistory().length).toBe(steps);

      // Giving control by hand closes them; Reset buzzers opens them again.
      service.setFaceOffWinner('B');
      expect(round().buzzersOpen).toBeFalse();
      service.resetBuzzers();
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      expect(round().buzzersOpen).toBeTrue();

      // A saved open face-off is restored closed (reload / takeover).
      persistence.saveGame(state(), service.getHistory());
      expect(persistence.loadGame()!.state.currentRound!.buzzersOpen).toBeTrue();
      service.restore(persistence.loadGame()!);
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      expect(round().buzzersOpen).toBeFalse();

      // Later phases never report open buzzers.
      service.startFaceOff();
      press('l');
      service.recordDecision('PLAY');
      expect(round().buzzersOpen).toBeFalse();
      subscription.unsubscribe();
    });

    it('reports buzzers closed when the keys cannot be armed', () => {
      service.loadQuestion('q1');
      spyOn(buzzer, 'activateBuzzers').and.returnValue(false);
      service.startFaceOff();
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      expect(round().buzzersOpen).toBeFalse();
      expect(notifications.error).toHaveBeenCalled();
    });

    it('re-reads the keys when they change while armed', () => {
      service.loadQuestion('q1');
      service.startFaceOff();

      expect(service.updateBuzzerKey('A', 'q').hasConflict).toBeFalse();
      press('a');
      expect(state().phase).toBe(GamePhase.FACE_OFF);
      press('q');
      expect(round().faceOff?.winner).toBe('A');
    });

    it('rejects modifier, navigation and function keys as buzzer keys', () => {
      const rejected = [
        'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Enter', 'Escape', ' ',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', 'F1', 'F12', '',
      ];
      for (const key of rejected) {
        const result = service.updateBuzzerKey('A', key);
        expect(result.hasConflict).withContext(`key "${key}"`).toBeTrue();
        expect(result.message).withContext(`key "${key}"`).toBeTruthy();
      }
      expect(state().teamA.buzzerKey).toBe('a');

      expect(service.updateBuzzerKey('A', 'L').hasConflict).toBeTrue();
      expect(service.updateBuzzerKey('A', 'Q').hasConflict).toBeFalse();
      expect(state().teamA.buzzerKey).toBe('q');
      expect(service.updateBuzzerKey('B', ';').hasConflict).toBeFalse();
    });
  });

  describe('score validation (I)', () => {
    it('accepts only whole numbers from 0 to 99999', () => {
      const invalid: unknown[] = [null, undefined, NaN, 12.5, -1, 100000, 1e21, Infinity, '50', ''];
      for (const value of invalid) {
        const result = service.updateTeamScore('A', value as number);
        expect(result.ok).withContext(String(value)).toBeFalse();
        expect(result.error).withContext(String(value)).toBeTruthy();
      }
      expect(state().teamA.totalScore).toBe(0);
      expect(notifications.warn).toHaveBeenCalled();

      expect(service.updateTeamScore('A', 99999).ok).toBeTrue();
      expect(service.updateTeamScore('B', 0).ok).toBeTrue();
      expect(state().teamA.totalScore).toBe(99999);
    });
  });

  describe('team names', () => {
    it('returns an error for an empty or over-long name without changing it', () => {
      expect(service.updateTeamName('A', '   ').ok).toBeFalse();
      expect(service.updateTeamName('A', 'x'.repeat(51)).ok).toBeFalse();
      expect(state().teamA.name).toBe('Team A');
      expect(service.updateTeamName('A', '  Bishop ').ok).toBeTrue();
      expect(state().teamA.name).toBe('Bishop');
    });
  });

  it('starts with the connection pill off and the question hidden (L)', () => {
    expect(state().boardSettings.showConnectionStatus).toBeFalse();
    expect(state().questionVisible).toBeFalse();
  });
});
