import { QuestionService } from './question.service';
import { ValidationService } from './validation.service';

describe('QuestionService bundled questions', () => {
  let service: QuestionService;

  beforeEach(() => {
    service = new QuestionService(new ValidationService());
  });

  it('starts with the bundled question pack ready to play', () => {
    expect(service.getTotalQuestionCount()).toBe(1828);

    const firstQuestion = service.allQuestions()[0];
    expect(firstQuestion.questionText).toBe('Name something you associate with Egypt');
    expect(firstQuestion.answers.length).toBe(8);
    expect(firstQuestion.source).toBe('bundled');
    expect(service.getQuestionById(firstQuestion.id)).toBe(firstQuestion);
  });

  it('puts imported questions first while retaining bundled questions', () => {
    const result = service.importFromJSON({
      'Name something custom for a party': [
        ['Cake', 60],
        ['Music', 40],
      ],
    });

    expect(result.valid.length).toBe(1);
    expect(service.getTotalQuestionCount()).toBe(1829);
    expect(service.allQuestions()[0].questionText).toBe(
      'Name something custom for a party'
    );
    expect(service.allQuestions()[0].source).toBe('imported');
  });

  it('keeps strict validation for user files with more than eight answers', () => {
    const result = service.importFromJSON({
      'Name nine things': Array.from({ length: 9 }, (_, index) => [
        `Answer ${index + 1}`,
        9 - index,
      ]),
    });

    expect(result.valid).toEqual([]);
    expect(result.invalid[0].reason).toBe('Answer array has more than 8 items');
    expect(service.getTotalQuestionCount()).toBe(1828);
  });
});
