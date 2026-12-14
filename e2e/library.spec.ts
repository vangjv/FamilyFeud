import { expect, test } from '@playwright/test';
import {
  SAMPLE,
  award,
  boardTile,
  capture,
  expectBoardPhase,
  expectNoErrors,
  faceOff,
  findLibraryRow,
  importFile,
  importSample,
  loadFromLibrary,
  openGame,
  openTab,
  queueSamples,
  reveal,
} from './support/game';

const HILLBILLY = 'Name an instrument in a real "Hillbilly" band';

test.describe('question library and queue', () => {
  test('queued, on-board and used questions are marked, and the queue can be reordered', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet', 'feet']);

    const queueTexts = host.getByTestId('queue-item').locator('.item-text');
    await expect(queueTexts).toHaveText([SAMPLE.kitchen.text, SAMPLE.pet.text, SAMPLE.feet.text]);
    await expect(host.getByTestId('queue-slot')).toHaveText([/Round 1\s*×1/, /Round 2\s*×2/, /Round 3\s*×3/]);
    await expect(host.getByTestId('queue-count')).toContainText('3 questions in queue');

    // Library rows show what is already queued, and cannot be queued twice.
    const rows = host.getByTestId('library-row');
    await expect(rows.nth(0).getByTestId('marker-queued')).toBeVisible();
    await expect(rows.nth(0).getByTestId('queue-add')).toBeDisabled();
    await expect(rows.nth(0).getByTestId('queue-add')).toContainText('Queued');
    await expect(rows.nth(3).getByTestId('marker-queued')).toHaveCount(0);
    await expect(rows.nth(3).getByTestId('queue-add')).toBeEnabled();

    // Reorder with the buttons; ends of the list cannot move further.
    const items = host.getByTestId('queue-item');
    await expect(items.nth(0).getByTestId('queue-move-up')).toBeDisabled();
    await expect(items.nth(2).getByTestId('queue-move-down')).toBeDisabled();
    await items.nth(0).getByTestId('queue-move-down').click();
    await expect(queueTexts).toHaveText([SAMPLE.pet.text, SAMPLE.kitchen.text, SAMPLE.feet.text]);
    await items.nth(2).getByTestId('queue-move-up').click();
    await expect(queueTexts).toHaveText([SAMPLE.pet.text, SAMPLE.feet.text, SAMPLE.kitchen.text]);
    // Round slots follow the position, not the question.
    await expect(host.getByTestId('queue-slot')).toHaveText([/Round 1\s*×1/, /Round 2\s*×2/, /Round 3\s*×3/]);
    await items.nth(1).getByTestId('queue-remove').click();
    await expect(queueTexts).toHaveText([SAMPLE.pet.text, SAMPLE.kitchen.text]);
    await capture(host, testInfo, 'host-questions-queue-reordered');

    // "Next Question" loads the new first entry, which becomes "On board".
    await host.getByTestId('queue-load-next').click();
    await expectBoardPhase(board, 'QUESTION_LOADED');
    await expect(host.getByTestId('queue-on-board')).toContainText(SAMPLE.pet.text);
    await expect(queueTexts).toHaveText([SAMPLE.kitchen.text]);
    await expect(rows.nth(1).getByTestId('marker-loaded')).toBeVisible();
    await expect(rows.nth(1).getByTestId('queue-add')).toBeDisabled();
    await expect(host.getByTestId('load-now').first()).toBeDisabled();
    await expect(host.getByTestId('load-now-reason')).toContainText(/A round is in progress/);

    // Once its round is scored the question is marked "Used" for the rest of the game.
    await openTab(host, 'Game Control');
    await faceOff(host);
    await reveal(host, 'Dog');
    await award(host);
    await openTab(host, 'Questions');
    await expect(rows.nth(1).getByTestId('marker-used')).toBeVisible();
    await expect(rows.nth(1)).toHaveClass(/is-used/);
    await expect(rows.nth(0).getByTestId('marker-queued')).toBeVisible();
    await expect(rows.nth(2).getByTestId('marker-used')).toHaveCount(0);
    await expect(host.getByTestId('load-now').first()).toBeEnabled();
    await capture(host, testInfo, 'host-questions-markers');
    await host.setViewportSize({ width: 1280, height: 720 });
    await expect(host.getByTestId('queue-load-next')).toBeInViewport({ ratio: 1 });
    await expect(rows.first()).toBeInViewport();
    await capture(host, testInfo, 'host-questions-markers-1280x720');
    expectNoErrors(game);
  });

  test('search matches answers as well as questions, and the category filter narrows the list', async ({
    context,
  }, testInfo) => {
    const game = await openGame(context);
    const { host } = game;
    await importSample(host);
    const search = host.getByTestId('library-search');
    const count = host.getByTestId('library-count');
    const rows = host.getByTestId('library-row');

    // An answer of an imported question.
    await search.fill('refrigerator');
    await expect(rows).toHaveCount(await rows.count());
    await expect(rows.locator('.question-text').filter({ hasText: SAMPLE.kitchen.text })).toHaveCount(1);
    await expect(count).toContainText(/Showing\s*\d+\s*of\s*1,833 questions/);

    // An answer of a bundled question (the word is not in the question text).
    await search.fill('washboard');
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('.question-text')).toHaveText(HILLBILLY);
    await expect(count).toContainText(/Showing\s*1\s*of\s*1,833/);

    // Question text still matches, case-insensitively.
    await search.fill('POPULAR PET');
    await expect(rows.first().locator('.question-text')).toHaveText(SAMPLE.pet.text);

    await search.fill('zzqqxx-no-such-thing');
    await expect(host.getByTestId('library-no-results')).toBeVisible();
    await host.getByTestId('library-search-clear').click();
    await expect(search).toHaveValue('');
    await expect(count).toContainText('1,833');

    // Category filter.
    const category = host.getByTestId('category-filter');
    await expect(category.locator('option').first()).toContainText('All categories (1,833)');
    await category.selectOption('Animals');
    await expect(count).toContainText(/Showing\s*68\s*of\s*1,833/);
    await expect(rows.first().locator('.meta-text')).toContainText('Animals ·');
    await capture(host, testInfo, 'host-questions-category-filter');
    // Search inside the category.
    await search.fill('dog');
    const inCategory = await rows.count();
    expect(inCategory).toBeGreaterThan(0);
    expect(inCategory).toBeLessThan(68);
    for (const meta of await rows.locator('.meta-text').allInnerTexts()) {
      expect(meta).toContain('Animals ·');
    }

    // Filters survive a trip to another tab, and clear with one click.
    await openTab(host, 'Game Control');
    await openTab(host, 'Questions');
    await expect(search).toHaveValue('dog');
    await expect(category).toHaveValue('Animals');
    await host.getByTestId('library-clear-filters').click();
    await expect(search).toHaveValue('');
    await expect(category).toHaveValue('');
    await expect(count).toContainText('1,833');

    // Preview shows every answer without loading the question.
    const row = await findLibraryRow(host, SAMPLE.kitchen.text);
    await row.getByTestId('library-preview').click();
    const dialog = host.getByTestId('preview-dialog');
    await expect(dialog).toContainText('Refrigerator');
    await expect(dialog).toContainText('100 points in total');
    await host.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    expectNoErrors(game);
  });

  test('a valid file imports, and over-long questions, over-long answers and nine answers are refused inline', async ({
    context,
  }, testInfo) => {
    const game = await openGame(context);
    const { host } = game;
    const longQuestion = `Name something ${'x'.repeat(146)}`; // 161 characters
    const edgeQuestion = `Name something ${'y'.repeat(145)}`; // 160 characters
    expect(longQuestion).toHaveLength(161);
    expect(edgeQuestion).toHaveLength(160);
    const nine = Array.from({ length: 9 }, (_, index) => [`Answer ${index + 1}`, 20 - index]);

    await importFile(host, {
      name: 'mixed.json',
      json: {
        'Name a test fruit that is valid': [
          ['Apple', 60],
          ['Pear', 40],
        ],
        [edgeQuestion]: [['Z'.repeat(40), 100]],
        [longQuestion]: [['Too long question', 100]],
        'Name a question with a 41 character answer': [['A'.repeat(41), 100]],
        'Name a question with nine answers': nine,
      },
    });

    const result = host.getByTestId('import-result');
    await expect(result).toContainText(/Imported:\s*2 questions/);
    await expect(result).toContainText('from mixed.json');
    await expect(host.getByTestId('import-skipped')).toContainText('Not imported: 3');
    const problems = host.getByTestId('import-error');
    await expect(problems).toHaveCount(3);
    await expect(problems.nth(0)).toContainText('Question text is 161 characters; the maximum is 160');
    await expect(problems.nth(1)).toContainText('Name a question with a 41 character answer');
    await expect(problems.nth(1)).toContainText('is 41 characters; the maximum is 40');
    await expect(problems.nth(2)).toContainText('Name a question with nine answers');
    await expect(problems.nth(2)).toContainText('more than 8 items');
    await capture(host, testInfo, 'host-import-rejections');

    // Only the valid ones are in the library (the limits themselves are accepted).
    await expect(host.getByTestId('library-count')).toContainText('1,830');
    await expect(host.locator('.question-list .question-text').first()).toHaveText(
      'Name a test fruit that is valid',
    );
    const search = host.getByTestId('library-search');
    await search.fill('nine answers');
    await expect(host.getByTestId('library-no-results')).toBeVisible();
    await search.fill('yyyyyyyyyy');
    await expect(host.getByTestId('library-row')).toHaveCount(1);
    await search.fill('');

    // A file that is not JSON at all is reported the same way — no alert, no console error.
    await importFile(host, { name: 'broken.json', json: '{ not json' });
    await expect(result).toContainText(/Imported:\s*0 questions/);
    await expect(host.getByTestId('import-error')).toContainText(/not valid JSON/);
    await expect(host.getByTestId('library-count')).toContainText('1,830');
    await host.getByTestId('import-dismiss').click();
    await expect(result).toHaveCount(0);

    // The standard sample still imports cleanly afterwards.
    await importSample(host);
    await expect(host.getByTestId('import-skipped')).toHaveCount(0);
    await expect(host.getByTestId('library-count')).toContainText('1,835');
    expectNoErrors(game);
  });

  test('a bundled question that used to contain &x22; shows real quotation marks on the board', async ({
    context,
  }, testInfo) => {
    const game = await openGame(context);
    const { host, board } = game;
    await openTab(host, 'Questions');

    // No raw entity is left anywhere in the library.
    const search = host.getByTestId('library-search');
    for (const leftover of ['&x22;', 'x22', '&quot;', '&amp;']) {
      await search.fill(leftover);
      await expect(host.getByTestId('library-no-results'), `"${leftover}" in the library`).toBeVisible();
    }
    await search.fill('');

    await loadFromLibrary(host, HILLBILLY);
    await expect(host.locator('app-answer-control-panel .question-text')).toHaveText(HILLBILLY);
    await host.getByTestId('show-question').click();
    await expect(board.getByTestId('board-question')).toHaveText(HILLBILLY);
    const boardText = await board.getByTestId('board-question').innerText();
    expect(boardText).toContain('"Hillbilly"');
    expect(boardText).not.toMatch(/&x22;|&quot;|x22/);
    await capture(board, testInfo, 'board-question-with-quotes');

    await faceOff(host, { showQuestion: false });
    await reveal(host, 'Banjo');
    await expect(boardTile(board, 0)).toContainText(/banjo/i);
    expectNoErrors(game);
  });
});
