import { expect, test, type Page } from '@playwright/test';
import {
  BOARD_1080,
  BOARD_4K,
  SAMPLE,
  addStrikes,
  award,
  boardStrikes,
  boardTeamName,
  boardTile,
  capture,
  expectBoardFits,
  expectNoErrors,
  expectPhase,
  expectTextFits,
  faceOff,
  importFile,
  loadFromLibrary,
  openGame,
  openTab,
  reveal,
  startSampleRound,
} from './support/game';

/** Pads a phrase with whole words to an exact length (realistic wrapping, no 100-letter "word"). */
function exactly(length: number, seed: string, filler: string[]): string {
  let text = seed;
  let index = 0;
  while (text.length < length) {
    const word = filler[index % filler.length];
    index += 1;
    text = text.length + 1 + word.length <= length ? `${text} ${word}` : text + 'x';
  }
  return text.slice(0, length);
}

const WORDS = ['that', 'people', 'usually', 'remember', 'whenever', 'they', 'visit', 'grandparents', 'during', 'holidays'];
const LONG_QUESTION = exactly(160, 'Name something surprisingly specific', WORDS);
const LONG_ANSWERS = Array.from({ length: 8 }, (_, index) =>
  exactly(40, `Answer ${index + 1} is the`, ['very', 'long', 'response', 'somebody', 'gave']),
);
const LONG_TEAM_A = exactly(50, 'The Extraordinarily', ['Long', 'Named', 'Anderson', 'Family']);
const LONG_TEAM_B = exactly(50, 'Bartholomew', ['and', 'the', 'Magnificent', 'Bennett', 'Clan']);

/** Every text the audience reads, paired with the panel it must stay inside. */
const ROUND_TEXT = [
  { text: '[data-testid="board-question"] h1', panel: '.question-container' },
  { text: '.team-name-text', panel: 'app-team-score' },
  { text: '.team-points', panel: 'app-team-score' },
  { text: '.round-score-display .label', panel: '.round-score-display' },
  { text: '.round-score-display .value', panel: '.round-score-display' },
] as const;
const STRIP_TEXT = [{ text: '.strip-line', panel: '.decision-content' }] as const;
const ANSWER_TEXT = [
  { text: '.flipper.revealed .answer-text-inner', panel: '.back' },
  { text: '.flipper.revealed .answer-points', panel: '.back' },
] as const;
const RESULT_TEXT = [{ text: '.round-result', panel: '.result-banner' }] as const;
const WINNER_TEXT = [
  { text: '.winner-kicker', panel: '.winner-card' },
  { text: '.winner-name', panel: '.winner-name-box' },
  { text: '.final-score', panel: '.winner-card' },
  { text: '.team-name-text', panel: 'app-team-score' },
] as const;

async function atBothSizes(
  board: Page,
  check: (size: { width: number; height: number }) => Promise<void>,
): Promise<void> {
  for (const size of [BOARD_1080, BOARD_4K]) {
    await board.setViewportSize(size);
    await expectBoardFits(board);
    await check(size);
  }
  await board.setViewportSize(BOARD_1080);
}

test.describe('board text fit', () => {
  test('a 160-character question, 40-character answers and 50-character team names fit at 1080p and 4K', async ({
    context,
  }, testInfo) => {
    test.setTimeout(180_000);
    expect(LONG_QUESTION).toHaveLength(160);
    expect(LONG_TEAM_A).toHaveLength(50);
    expect(LONG_TEAM_B).toHaveLength(50);
    for (const answer of LONG_ANSWERS) expect(answer).toHaveLength(40);

    const game = await openGame(context);
    const { host, board } = game;
    await openTab(host, 'Setup');
    await host.locator('#teamAName').fill(LONG_TEAM_A);
    await host.locator('#teamBName').fill(LONG_TEAM_B);
    await expect(host.getByTestId('team-name-count-A')).toHaveText('50/50');
    await host.getByTestId('max-rounds').selectOption('2');
    await expect(boardTeamName(board, 'A')).toHaveText(LONG_TEAM_A);

    // Title card with long names.
    await atBothSizes(board, async (size) => {
      await expectTextFits(board, [{ text: '.team-name-text', panel: 'app-team-score' }]);
      await capture(board, testInfo, `board-long-names-idle-${size.width}x${size.height}`);
    });

    await importFile(host, {
      name: 'long.json',
      json: {
        [LONG_QUESTION]: LONG_ANSWERS.map((answer, index) => [answer, 30 - index * 3]),
        'Name a second long-game question': [['Only answer', 99]],
      },
    });
    await expect(host.getByTestId('import-result')).toContainText(/Imported:\s*2 questions/);
    await loadFromLibrary(host, LONG_QUESTION);
    await host.getByTestId('show-question').click();
    await expect(board.getByTestId('board-question')).toHaveText(LONG_QUESTION);

    // Face-off open.
    await host.getByTestId('open-buzzers').click();
    await atBothSizes(board, async () => {
      await expectTextFits(board, [...ROUND_TEXT, ...STRIP_TEXT]);
    });

    // Buzzed first: <50-character name> + "Play or pass?"
    await host.keyboard.press('l');
    await expectPhase(host, 'DECISION');
    await atBothSizes(board, async (size) => {
      await expectTextFits(board, [...ROUND_TEXT, ...STRIP_TEXT]);
      await capture(board, testInfo, `board-long-text-buzzed-${size.width}x${size.height}`);
    });

    // Passed · now playing: <50-character name>, with every answer face-up.
    await host.getByTestId('decision-pass').click();
    for (const answer of LONG_ANSWERS.slice(0, 7)) {
      await reveal(host, answer);
    }
    await expect(board.locator('.flipper.revealed')).toHaveCount(7);
    await expect(boardTile(board, 6)).toContainText(new RegExp(LONG_ANSWERS[6], 'i'));
    await atBothSizes(board, async (size) => {
      await expectTextFits(board, [...ROUND_TEXT, ...STRIP_TEXT, ...ANSWER_TEXT]);
      await capture(board, testInfo, `board-long-text-playing-${size.width}x${size.height}`);
    });

    // Chance to steal: <50-character name>
    await addStrikes(host, 3);
    await expect(board.getByTestId('strike-flash')).toHaveCount(0, { timeout: 4_000 });
    await atBothSizes(board, async (size) => {
      await expectTextFits(board, [...ROUND_TEXT, ...STRIP_TEXT, ...ANSWER_TEXT]);
      await capture(board, testInfo, `board-long-text-steal-${size.width}x${size.height}`);
    });

    // Steal! N points to <50-character name>, all eight answers up.
    await host.getByRole('button', { name: `Steal with ${LONG_ANSWERS[7]}`, exact: true }).click();
    await expectPhase(host, 'ROUND_ENDED');
    await expect(board.locator('.flipper.revealed')).toHaveCount(8);
    await atBothSizes(board, async (size) => {
      await expectTextFits(board, [...ROUND_TEXT, ...RESULT_TEXT, ...ANSWER_TEXT]);
      await capture(board, testInfo, `board-long-text-round-over-${size.width}x${size.height}`);
    });

    // Large-text mode must still fit the same worst case.
    await openTab(host, 'Setup');
    await host.getByRole('switch', { name: /Large Text Mode/i }).click();
    await expect(board.locator('.board-main.large-text')).toBeVisible();
    await atBothSizes(board, async (size) => {
      await expectTextFits(board, [...ROUND_TEXT, ...RESULT_TEXT, ...ANSWER_TEXT]);
      await capture(board, testInfo, `board-long-text-large-text-${size.width}x${size.height}`);
    });
    await host.getByRole('switch', { name: /Large Text Mode/i }).click();
    await expect(board.locator('.board-main.large-text')).toHaveCount(0);

    // Final round with a doubled result line, then the winner card with a 50-character name.
    await loadFromLibrary(host, 'Name a second long-game question');
    await faceOff(host);
    await reveal(host, 'Only answer');
    await award(host);
    await expect(board.getByTestId('board-round-result')).toContainText('99 × 2');
    await atBothSizes(board, async () => {
      await expectTextFits(board, [...ROUND_TEXT, ...RESULT_TEXT, ...ANSWER_TEXT]);
    });
    await host.getByTestId('finish-game').click();
    await expect(board.getByTestId('board-winner')).toContainText(LONG_TEAM_A);
    await atBothSizes(board, async (size) => {
      await expectTextFits(board, WINNER_TEXT);
      await capture(board, testInfo, `board-long-text-winner-${size.width}x${size.height}`);
    });

    // The host console copes with the same names and question.
    await openTab(host, 'Game Control');
    const hostOverflow = await host.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(hostOverflow, 'host must not scroll sideways with long names').toBeFalsy();
    await capture(host, testInfo, 'host-long-names-1440x900');
    await host.setViewportSize({ width: 1280, height: 720 });
    expect(
      await host.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1),
    ).toBeFalsy();
    await capture(host, testInfo, 'host-long-names-1280x720');
    expectNoErrors(game);
  });
});

test.describe('board rendering', () => {
  test('revealed tiles do not re-animate when a strike or any other update arrives', async ({
    context,
  }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await startSampleRound(game);
    await reveal(host, 'Refrigerator');
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    // Let the flip finish, then watch the answer grid for ANY new animation or transition.
    await expect
      .poll(() => board.locator('.answer-grid').evaluate((grid) => grid.getAnimations({ subtree: true }).length))
      .toBe(0);
    await board.evaluate(() => {
      const grid = document.querySelector('.answer-grid')!;
      const log: string[] = [];
      for (const type of ['animationstart', 'transitionrun', 'transitionstart']) {
        grid.addEventListener(type, (event) => {
          const target = event.target as HTMLElement;
          log.push(`${type}:${target.className}`);
        });
      }
      const tiles = Array.from(grid.querySelectorAll('.answer-slot-container'));
      tiles.forEach((tile, index) => tile.setAttribute('data-probe', String(index)));
      const removed: string[] = [];
      new MutationObserver((records) => {
        for (const record of records) {
          record.removedNodes.forEach((node) => {
            if (node instanceof HTMLElement && node.matches('.answer-slot-container, .flipper, .back, .front')) {
              removed.push(node.className);
            }
          });
        }
      }).observe(grid, { childList: true, subtree: true });
      Object.assign(window, { __tileLog: log, __tileRemoved: removed });
    });
    const tileActivity = () =>
      board.evaluate(() => {
        const w = window as unknown as { __tileLog: string[]; __tileRemoved: string[] };
        return {
          events: [...w.__tileLog],
          removed: [...w.__tileRemoved],
          probes: document.querySelectorAll('.answer-slot-container[data-probe]').length,
          running: document.querySelector('.answer-grid')!.getAnimations({ subtree: true }).length,
        };
      });
    const quiet = { events: [], removed: [], probes: 8, running: 0 };

    // Strikes, a score change, a face-off-style state change and a settings change.
    await addStrikes(host, 2);
    await expect(boardStrikes(board)).toHaveCount(2);
    await host.getByTestId('score-adjust-B-10').click();
    await host.getByTestId('switch-playing-team').click();
    await host.getByTestId('question-visibility').click();
    await host.getByTestId('question-visibility').click();
    await host.getByTestId('undo').click();
    await expect(board.getByTestId('board-status-strip')).toContainText(/Playing:\s*Team A/i);
    await board.waitForTimeout(800);
    expect(await tileActivity()).toEqual(quiet);

    // A new reveal animates exactly the tile that turned, and nothing else.
    await reveal(host, 'Sink');
    await expect(boardTile(board, 2)).toContainText(/sink/i);
    await expect
      .poll(async () => (await tileActivity()).events.filter((event) => event.startsWith('transitionrun')).length)
      .toBe(1);
    const afterReveal = await tileActivity();
    expect(afterReveal.removed).toEqual([]);
    expect(afterReveal.probes).toBe(8);
    expect(afterReveal.events.every((event) => event.includes('flipper'))).toBeTruthy();
    expectNoErrors(game);
  });

  test('hidden answers are never present in the board DOM', async ({ context }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    const answers = SAMPLE.kitchen.answers;
    const present = async () => {
      const html = (await board.locator('html').innerHTML()).toLowerCase();
      return answers.filter(([answer]) => html.includes(answer.toLowerCase())).map(([answer]) => answer);
    };

    await startSampleRound(game, 'kitchen', { decision: null });
    expect(await present()).toEqual([]);
    await expect(board.locator('.answer-points')).toHaveCount(0);
    // Numbered fronts only for the four real answers; the rest are blank slots.
    await expect(board.locator('.slot-number')).toHaveText(['1', '2', '3', '4']);
    await expect(board.locator('.answer-slot-container.blank')).toHaveCount(4);

    await host.getByTestId('decision-play').click();
    await reveal(host, 'Stove');
    await expect(boardTile(board, 1)).toContainText(/stove/i);
    expect(await present()).toEqual(['Stove']);
    await expect(board.locator('.answer-points')).toHaveText(['32']);

    // Hiding it again removes it from the DOM, not just from view.
    await host.getByRole('button', { name: 'Hide Stove', exact: true }).click();
    await expect.poll(present).toEqual([]);
    await expect(board.locator('.answer-points')).toHaveCount(0);

    // Through a steal and the scored round only revealed answers are ever in the page.
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 3);
    expect(await present()).toEqual(['Refrigerator']);
    await host.getByTestId('steal-missed').click();
    await expectPhase(host, 'ROUND_ENDED');
    expect(await present()).toEqual(['Refrigerator']);
    await board.reload({ waitUntil: 'domcontentloaded' });
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    expect(await present()).toEqual(['Refrigerator']);
    await host.getByTestId('reveal-all').click();
    await expect.poll(present).toEqual(answers.map(([answer]) => answer));
    expectNoErrors(game);
  });
});
