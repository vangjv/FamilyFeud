import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

function collectUnexpectedErrors(page: Page, label: string, errors: string[]): void {
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`${label} console: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    errors.push(`${label} page: ${error.message}`);
  });
}

async function assertBoardFits(board: Page): Promise<void> {
  const fit = await board.evaluate(() => {
    const required = [
      '.board-main',
      '.question-display',
      '.answer-board',
      'app-strike-indicator',
      'app-team-score',
    ];
    const bounds = required.flatMap((selector) =>
      Array.from(document.querySelectorAll(selector)).map((element) => {
        const rect = element.getBoundingClientRect();
        return { selector, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      }),
    );

    return {
      canScrollX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      canScrollY: document.documentElement.scrollHeight > document.documentElement.clientHeight,
      width: window.innerWidth,
      height: window.innerHeight,
      bounds,
    };
  });

  expect(fit.canScrollX, 'board must not scroll horizontally').toBeFalsy();
  expect(fit.canScrollY, 'board must not scroll vertically').toBeFalsy();
  for (const rect of fit.bounds) {
    expect(rect.left, `${rect.selector} left`).toBeGreaterThanOrEqual(0);
    expect(rect.top, `${rect.selector} top`).toBeGreaterThanOrEqual(0);
    expect(rect.right, `${rect.selector} right`).toBeLessThanOrEqual(fit.width);
    expect(rect.bottom, `${rect.selector} bottom`).toBeLessThanOrEqual(fit.height);
  }
}

async function reviewMoment(
  host: Page,
  board: Page,
  testInfo: TestInfo,
  name: string,
  pauseMs = 900,
  capture: 'none' | 'host' | 'board' | 'both' = 'none',
): Promise<void> {
  await assertBoardFits(board);
  const screenshots: Promise<Buffer>[] = [];
  if (capture === 'host' || capture === 'both') {
    screenshots.push(host.screenshot({ path: testInfo.outputPath(`host-${name}.png`) }));
  }
  if (capture === 'board' || capture === 'both') {
    screenshots.push(board.screenshot({ path: testInfo.outputPath(`board-${name}.png`) }));
  }
  await Promise.all(screenshots);
  await host.waitForTimeout(pauseMs);
}

async function revealAnswer(host: Page, answer: string): Promise<void> {
  await host
    .locator('app-answer-control-panel .answer-item')
    .filter({ hasText: answer })
    .getByRole('button', { name: 'Reveal', exact: true })
    .click();
}

test('records a complete three-round family game for review', async ({ browser }, testInfo) => {
  test.setTimeout(360_000);

  await mkdir(testInfo.outputDir, { recursive: true });
  const rawVideoDir = testInfo.outputPath('raw-video');
  await mkdir(rawVideoDir, { recursive: true });

  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:4300',
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: rawVideoDir,
      size: { width: 1920, height: 1080 },
    },
  });
  context.setDefaultTimeout(10_000);
  const unexpectedErrors: string[] = [];
  const host = await context.newPage();
  collectUnexpectedErrors(host, 'host', unexpectedErrors);
  await host.goto('/host');
  await expect(host.getByRole('heading', { name: /Family Feud Host/i })).toBeVisible();

  const boardPromise = host.waitForEvent('popup');
  await host.getByRole('button', { name: /Open Board Window/i }).click();
  const board = await boardPromise;
  collectUnexpectedErrors(board, 'board', unexpectedErrors);
  await board.setViewportSize({ width: 1920, height: 1080 });
  await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

  const hostVideo = host.video();
  const boardVideo = board.video();

  try {
    await host.getByRole('tab', { name: /Setup/i }).click();
    await host.locator('#teamAName').fill('Anderson Family');
    await host.locator('#teamBName').fill('Bennett Family');
    await host.locator('#teamAKey').press('q');
    await host.locator('#teamBKey').press('p');
    await expect(board.locator('app-team-score').first()).toContainText('Anderson Family');
    await expect(board.locator('app-team-score').last()).toContainText('Bennett Family');
    await reviewMoment(host, board, testInfo, 'setup-connected', 900, 'both');

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await expect(host.getByText(/Imported:\s*5 questions/i)).toBeVisible();
    const library = host.locator('app-question-library');

    // Round 1: Anderson plays, reveals two answers, then Bennett steals successfully.
    await library.locator('.load-button').nth(0).click();
    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-1-question');
    await host.getByRole('tab', { name: /Game Control/i }).click();
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await reviewMoment(host, board, testInfo, 'round-1-faceoff');
    await host.keyboard.press('q');
    await expect(board.locator('app-team-score').first().locator('.buzzed-emoji')).toBeVisible();
    await host.keyboard.press('p');
    await expect(host.getByText(/Anderson Family won the face-off/i)).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-1-buzz-winner');
    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await expect(board.getByText(/Anderson Family chose to PLAY/i)).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-1-play');

    await revealAnswer(host, 'Refrigerator');
    await expect(
      board.locator('.answer-slot-container').nth(0).getByText('REFRIGERATOR'),
    ).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-1-first-answer');
    await revealAnswer(host, 'Stove');
    await expect(board.locator('.round-score-display .value')).toHaveText('77');
    await reviewMoment(host, board, testInfo, 'round-1-second-answer');

    const round1Strike = host.getByRole('button', { name: /Add Strike/i });
    for (let strike = 1; strike <= 3; strike += 1) {
      await round1Strike.click();
      await expect(board.locator('.strike-symbol.active')).toHaveCount(strike);
      await reviewMoment(
        host,
        board,
        testInfo,
        `round-1-strike-${strike}`,
        strike === 3 ? 1_200 : 650,
        strike === 3 ? 'board' : 'none',
      );
    }
    await expect(board.getByText(/Bennett Family has a chance to STEAL/i)).toBeVisible();
    await host.getByRole('button', { name: /Confirm steal for Bennett Family/i }).click();
    await expect(board.locator('app-team-score').last().locator('.team-points')).toHaveText('77');
    await reviewMoment(host, board, testInfo, 'round-1-steal-awarded');

    // Round 2: Bennett wins the buzz and passes. Anderson survives a missed steal.
    await host.getByRole('tab', { name: /Questions/i }).click();
    await library.locator('.load-button').nth(1).click();
    await host.getByRole('tab', { name: /Game Control/i }).click();
    await expect(host.getByText(/Round 2 of 3.*×2/i)).toBeVisible();
    await expect(board.getByText(/4 answers on the board/i)).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-2-question-hidden', 900, 'board');
    const round2QuestionVisible = host.getByRole('switch', {
      name: /Question (Visible|Hidden)/i,
    });
    await round2QuestionVisible.scrollIntoViewIfNeeded();
    await round2QuestionVisible.click();
    await expect(board.getByRole('heading', { name: 'Name a popular pet' })).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-2-question');
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await host.keyboard.press('p');
    await expect(board.locator('app-team-score').last().locator('.buzzed-emoji')).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-2-buzz-winner');
    await host.getByRole('button', { name: /^PASS$/i }).click();
    await expect(board.getByText(/Anderson Family is playing \(opponent passed\)/i)).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-2-pass');

    await revealAnswer(host, 'Dog');
    await revealAnswer(host, 'Cat');
    await expect(board.locator('.round-score-display .value')).toHaveText('93');
    await reviewMoment(host, board, testInfo, 'round-2-two-answers');
    const round2Strike = host.getByRole('button', { name: /Add Strike/i });
    await round2Strike.click();
    await round2Strike.click();
    await round2Strike.click();
    await expect(board.getByText(/Bennett Family has a chance to STEAL/i)).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-2-steal-opportunity', 1_200, 'both');
    await host.getByRole('button', { name: /Missed steal.*Anderson Family/i }).click();
    await expect(board.locator('app-team-score').first().locator('.team-points')).toHaveText('186');
    await reviewMoment(host, board, testInfo, 'round-2-missed-steal');

    // Off-happy-path recovery: refresh the read-only board between rounds and verify resync.
    await board.reload({ waitUntil: 'domcontentloaded' });
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await expect(board.locator('app-team-score').first().locator('.team-points')).toHaveText('186');
    await expect(board.locator('app-team-score').last().locator('.team-points')).toHaveText('77');
    await reviewMoment(host, board, testInfo, 'board-refresh-recovered');

    // Round 3: Anderson sweeps the board for triple points and wins the game.
    await host.getByRole('tab', { name: /Questions/i }).click();
    await library.locator('.load-button').nth(2).click();
    await host.getByRole('tab', { name: /Game Control/i }).click();
    await expect(host.getByText(/Round 3 of 3.*×3/i)).toBeVisible();
    await expect(board.getByText(/4 answers on the board/i)).toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-3-question-hidden');
    const round3QuestionVisible = host.getByRole('switch', {
      name: /Question (Visible|Hidden)/i,
    });
    await round3QuestionVisible.scrollIntoViewIfNeeded();
    await round3QuestionVisible.click();
    await expect(board.getByRole('heading', { name: 'Name something you wear on your feet' }))
      .toBeVisible();
    await reviewMoment(host, board, testInfo, 'round-3-question');
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await host.keyboard.press('q');
    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await reviewMoment(host, board, testInfo, 'round-3-play');

    const round3Answers = ['Shoes', 'Socks', 'Sandals', 'Boots'];
    for (let answer = 0; answer < round3Answers.length; answer += 1) {
      await revealAnswer(host, round3Answers[answer]);
      await reviewMoment(
        host,
        board,
        testInfo,
        `round-3-answer-${answer + 1}`,
        650,
        answer === round3Answers.length - 1 ? 'board' : 'none',
      );
    }
    await expect(board.locator('.round-score-display .value')).toHaveText('100');
    const scorePanel = host.locator('app-score-control-panel');
    await expect(scorePanel.locator('.round-points-info')).toContainText('100 × 3 = 300');
    await scorePanel.getByRole('button', { name: /Award to Anderson Family/i }).click();
    await expect(board.getByText(/Anderson Family WINS THE GAME/i)).toBeVisible();
    await expect(board.getByText(/Final score 486 – 77/i)).toBeVisible();
    await expect(host.getByText(/Anderson Family wins.*final score 486 to 77/i)).toBeVisible();
    await host.locator('.dashboard-content').evaluate((element) => element.scrollTo(0, 0));
    await host.locator('.tab-content').first().evaluate((element) => element.scrollTo(0, 0));
    await reviewMoment(host, board, testInfo, 'game-winner', 2_500, 'both');

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  } finally {
    await context.close();
    if (hostVideo) {
      await hostVideo.saveAs(testInfo.outputPath('host-complete-game.webm'));
    }
    if (boardVideo) {
      await boardVideo.saveAs(testInfo.outputPath('board-complete-game.webm'));
    }
  }
});
