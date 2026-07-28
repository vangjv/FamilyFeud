import { expect, test, type Page, type TestInfo } from '@playwright/test';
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

async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await page.screenshot({
    path: testInfo.outputPath(`${name}.png`),
    fullPage: true,
  });
}

test.describe('synchronized game quality gate', () => {
  test('host and board complete a scored round without layout or runtime failures', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];

    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);

    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });

    await host.goto('/host');
    await expect(host.getByRole('heading', { name: /Family Feud Host/i })).toBeVisible();

    await board.goto('/board');
    await expect(board.getByText(/Waiting for (host to start game|question)/i).first()).toBeVisible();
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await expect(host.getByText(/Imported:\s*5 questions/i)).toBeVisible();
    await host.locator('.question-list .load-button').first().click();

    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toBeVisible();
    await expect(board.locator('.answer-slot-container')).toHaveCount(8);
    await capture(board, testInfo, 'board-question-loaded');

    const boardDimensions = await board.evaluate(() => ({
      documentHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));
    expect(boardDimensions.documentHeight).toBeLessThanOrEqual(boardDimensions.viewportHeight);
    expect(boardDimensions.documentWidth).toBeLessThanOrEqual(boardDimensions.viewportWidth);

    await host.getByRole('tab', { name: /Game Control/i }).click();
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await expect(host.getByText(/Waiting for buzzer press/i)).toBeVisible();
    await capture(board, testInfo, 'board-face-off-armed');

    await host.keyboard.press('a');
    await expect(host.getByText(/Team A won the face-off/i)).toBeVisible();
    await host.getByRole('button', { name: /^PLAY$/i }).click();

    const firstReveal = host
      .locator('app-answer-control-panel')
      .getByRole('button', { name: 'Reveal', exact: true })
      .first();
    await firstReveal.click();
    await expect(host.locator('app-answer-control-panel .round-points-display')).toContainText('45');
    await expect(board.locator('.round-score-display .value')).toHaveText('45');
    await capture(board, testInfo, 'board-first-answer-revealed');

    const addStrike = host.getByRole('button', { name: /Add Strike/i });
    await addStrike.click();
    await addStrike.click();
    await addStrike.click();
    await expect(board.locator('app-strike-indicator .strike-symbol.active')).toHaveCount(3);
    await expect(addStrike).toBeDisabled();
    await capture(board, testInfo, 'board-three-strikes');

    await host.getByRole('button', { name: /Award to Team A/i }).click();
    await expect(board.locator('app-team-score').first().locator('.team-points')).toHaveText('45');
    await expect(board.getByText(/Waiting for question/i)).toBeVisible();
    await capture(board, testInfo, 'board-round-awarded');

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });
});
