import { QuestionService } from './question.service';
import { ValidationService } from './validation.service';

describe('QuestionService bundled questions', () => {
  let service: QuestionService;

  beforeEach(() => {
    localStorage.clear();
    service = new QuestionService(new ValidationService());
  });

  afterAll(() => localStorage.clear());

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

  it('contains no raw entity text and decodes the malformed &x22; form (M)', () => {
    const raw = service
      .allQuestions()
      .filter(
        (question) =>
          /&#?x?[0-9a-z]+;/i.test(question.questionText) ||
          question.answers.some((answer) => /&#?x?[0-9a-z]+;/i.test(answer.text))
      );
    expect(raw).toEqual([]);

    const result = service.importFromJSON({
      'Besides &x22;King&x22;, name a chess piece': [['The &x22;Queen&x22;', 60]],
    });
    expect(result.valid[0].questionText).toBe('Besides "King", name a chess piece');
    expect(result.valid[0].answers[0].text).toBe('The "Queen"');
  });

  it('searches answer text as well as question text (M)', () => {
    service.importFromJSON({
      'Name something custom for a party': [
        ['Zebracake', 60],
        ['Music', 40],
      ],
    });

    expect(service.searchQuestions('zebracake').map((question) => question.questionText)).toEqual([
      'Name something custom for a party',
    ]);
    expect(service.searchQuestions('CUSTOM FOR A PARTY').length).toBe(1);

    service.setSearchFilter('zebracake');
    expect(service.filteredQuestions().length).toBe(1);
    service.clearSearchFilter();
    expect(service.filteredQuestions().length).toBe(1829);
  });

  it('rejects over-long question and answer text with a clear reason (M)', () => {
    const result = service.importFromJSON({
      ['Q'.repeat(161)]: [['Fine', 10]],
      'Name something with a long answer': [['A'.repeat(41), 10]],
      ['Q'.repeat(160)]: [['A'.repeat(40), 10]],
    });

    expect(result.valid.length).toBe(1);
    expect(result.invalid.map((error) => error.reason)).toEqual([
      'Question text is 161 characters; the maximum is 160',
      jasmine.stringMatching(/is 41 characters; the maximum is 40$/),
    ]);
  });

  it('persists imported questions and restores them in a new instance (F)', () => {
    service.importFromJSON({ 'Name something custom for a party': [['Cake', 60]] });

    const reloaded = new QuestionService(new ValidationService());
    expect(reloaded.getTotalQuestionCount()).toBe(1829);
    expect(reloaded.allQuestions()[0].questionText).toBe('Name something custom for a party');
    expect(reloaded.allQuestions()[0].source).toBe('imported');

    reloaded.clearImportedQuestions();
    expect(reloaded.getTotalQuestionCount()).toBe(1828);
    expect(new QuestionService(new ValidationService()).getTotalQuestionCount()).toBe(1828);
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

  it('filters by category together with the search query and keeps both in the service', () => {
    expect(service.categories()).toEqual([]);

    service.applyCategoryMap({
      'Name something you associate with Egypt': 'Places & Locations',
      'Name the smartest animal': 'Animals',
    });
    service.importFromJSON({ 'Name something custom for a party': [['Pyramid cake', 60]] });

    expect(service.categories()).toEqual([
      { name: 'Animals', count: 1 },
      { name: 'Imported', count: 1 },
      { name: 'Places & Locations', count: 1 },
    ]);

    service.setCategoryFilter('Animals');
    expect(service.categoryFilter()).toBe('Animals');
    expect(service.filteredQuestions().map((question) => question.questionText)).toEqual([
      'Name the smartest animal',
    ]);

    service.setSearchFilter('pyramid');
    expect(service.searchQuery()).toBe('pyramid');
    expect(service.filteredQuestions()).toEqual([]);

    service.setCategoryFilter(null);
    expect(service.filteredQuestions().length).toBeGreaterThan(0);

    // Removing the imports removes their category and any filter on it.
    service.setCategoryFilter('Imported');
    service.clearSearchFilter();
    expect(service.filteredQuestions().length).toBe(1);
    service.clearImportedQuestions();
    expect(service.categoryFilter()).toBeNull();
    expect(service.filteredQuestions().length).toBe(1828);
  });

  it('remembers how many answers a bundled question had before the cut to eight', () => {
    const cut = service.allQuestions().filter(
      (question) => service.getOriginalAnswerCount(question.id) !== null
    );
    expect(cut.length).toBeGreaterThan(0);
    expect(cut.every((question) => question.answers.length === 8)).toBeTrue();
    expect(service.getOriginalAnswerCount(cut[0].id)!).toBeGreaterThan(8);
  });
});
