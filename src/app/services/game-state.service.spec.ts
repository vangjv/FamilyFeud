import { GamePhase } from '../models/game-phase';
import { Question } from '../models/question';
import { GameStateService } from './game-state.service';

describe('GameStateService state safeguards', () => {
  const questions: Question[] = [
    {
      id: 'question-1',
      questionText: 'Name something people bring to a picnic.',
      answers: [{ id: 'answer-1', text: 'Food', points: 10 }],
      source: 'custom',
    },
    {
      id: 'question-2',
      questionText: 'Name something found at a beach.',
      answers: [{ id: 'answer-2', text: 'Sand', points: 10 }],
      source: 'custom',
    },
  ];

  let service: GameStateService;

  beforeEach(() => {
    service = new GameStateService();
    service.setQuestionService({
      getQuestionById: (questionId: string) =>
        questions.find((question) => question.id === questionId) ?? null,
    });
    service.initializeGame();
  });

  function startPlayingRound(questionId = 'question-1'): void {
    service.loadQuestion(questionId);
    service.startFaceOff();
    service.recordFaceOffWinner('A', Date.now(), 'a');
    service.recordDecision('PLAY');
  }

  function finishRound(questionId = 'question-1'): void {
    startPlayingRound(questionId);
    service.revealAnswer('answer-1');
    service.awardPoints('A');
  }

  it('reveals answers after a face-off winner and before the play/pass decision', () => {
    service.loadQuestion('question-1');
    service.startFaceOff();
    service.recordFaceOffWinner('A', Date.now(), 'a');

    expect(() => service.revealAnswer('answer-1')).not.toThrow();
    expect(service.getCurrentState()?.phase).toBe(GamePhase.DECISION);
    expect(service.getCurrentState()?.currentRound?.roundPoints).toBe(10);
    expect(
      service.getCurrentState()?.currentRound?.answerStates.find(
        (answerState) => answerState.answerId === 'answer-1'
      )?.revealed
    ).toBeTrue();
  });

  it('keeps answers blocked until the face-off has a winner and after a buzzer reset', () => {
    service.loadQuestion('question-1');
    service.startFaceOff();

    expect(() => service.revealAnswer('answer-1')).toThrowError(
      'Answers can only be revealed after the face-off has a winner'
    );

    service.recordFaceOffWinner('A', Date.now(), 'a');
    service.resetBuzzers();

    expect(() => service.revealAnswer('answer-1')).toThrowError(
      'Answers can only be revealed after the face-off has a winner'
    );
  });

  it('preserves the queued question when an active round rejects loading', () => {
    service.loadQuestion('question-1');
    service.addToQueue('question-2');
    spyOn(console, 'error');

    expect(() => service.loadNextFromQueue()).toThrowError(
      'Finish the current round before loading another question.',
    );
    expect(service.getCurrentState()?.questionQueue).toEqual(['question-2']);
    expect(service.getCurrentState()?.currentRound?.question.id).toBe('question-1');
  });

  it('preserves the queued question when game over rejects loading', () => {
    finishRound();
    finishRound();
    finishRound();
    service.addToQueue('question-2');
    spyOn(console, 'error');

    expect(service.getCurrentState()?.phase).toBe(GamePhase.GAME_OVER);
    expect(() => service.loadNextFromQueue()).toThrowError(
      'The game is over. Start a new game before loading another question.',
    );
    expect(service.getCurrentState()?.questionQueue).toEqual(['question-2']);
  });

  it('rejects strikes until a playing team is active', () => {
    service.loadQuestion('question-1');

    expect(() => service.addStrike()).toThrowError(
      'Strikes can only be added while a team is playing',
    );
    expect(service.getCurrentState()?.currentRound?.strikeCount).toBe(0);

    service.startFaceOff();
    expect(() => service.addStrike()).toThrowError(
      'Strikes can only be added while a team is playing',
    );

    service.recordFaceOffWinner('A', Date.now(), 'a');
    service.recordDecision('PLAY');
    service.addStrike();

    expect(service.getCurrentState()?.currentRound?.strikeCount).toBe(1);
  });

  it('recomputes the game winner after final-score corrections', () => {
    finishRound();
    finishRound();
    finishRound();

    expect(service.getCurrentState()?.gameWinner).toBe('A');

    service.updateTeamScore('B', 75);
    expect(service.getCurrentState()?.gameWinner).toBe('B');

    service.updateTeamScore('A', 75);
    expect(service.getCurrentState()?.gameWinner).toBe('DRAW');

    service.updateTeamScore('A', 100);
    expect(service.getCurrentState()?.gameWinner).toBe('A');
  });
});
