import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import {
  BOARD_1080,
  HOST_DESKTOP,
  SAMPLE,
  addStrikes,
  boardBank,
  boardScore,
  boardStrikes,
  boardTeamName,
  boardTile,
  expectBoardFits,
  expectBoardPhase,
  expectPhase,
  hostScore,
  importSample,
  openTab,
  pageScrolls,
  queueSamples,
  reveal,
  settle,
  waitForBoardConnected,
  watchPage,
} from './support/game';

type Capture = 'none' | 'host' | 'board' | 'both';

/**
 * One review checkpoint: the board must fit, the host live console must not scroll,
 * then (optionally) both windows are photographed and the video lingers a moment.
 */
async function reviewMoment(
  host: Page,
  board: Page,
  testInfo: TestInfo,
  name: string,
  capture: Capture = 'both',
  pauseMs = 700,
): Promise<void> {
  await expectBoardFits(board);
  expect(await pageScrolls(host), `host scroll at ${name}`).toEqual({ x: false, y: false });
  if (capture !== 'none') {
    await Promise.all([settle(host), settle(board)]);
  }
  const shots: Promise<Buffer>[] = [];
  if (capture === 'host' || capture === 'both') {
    shots.push(host.screenshot({ path: testInfo.outputPath(`host-${name}.png`) }));
  }
  if (capture === 'board' || capture === 'both') {
    shots.push(board.screenshot({ path: testInfo.outputPath(`board-${name}.png`) }));
  }
  await Promise.all(shots);
  await host.waitForTimeout(pauseMs);
}

test('records a complete three-round family game for review', async ({ browser }, testInfo) => {
  test.setTimeout(360_000);

  await mkdir(testInfo.outputDir, { recursive: true });
  const rawVideoDir = testInfo.outputPath('raw-video');
  await mkdir(rawVideoDir, { recursive: true });

  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:4300',
    viewport: HOST_DESKTOP,
    recordVideo: {
      dir: rawVideoDir,
      size: { width: 1920, height: 1080 },
    },
  });
  context.setDefaultTimeout(10_000);
  const errors: string[] = [];
  const dialogs: string[] = [];
  const host = await context.newPage();
  watchPage(host, 'host', errors, dialogs);
  await host.goto('/host');
  await expect(host.getByRole('heading', { name: 'Host Console' })).toBeVisible();
  await expect(host.getByTestId('host-active')).toBeVisible();

  const boardPromise = host.waitForEvent('popup');
  await host.getByTestId('open-board').click();
  const board = await boardPromise;
  watchPage(board, 'board', errors, dialogs);
  await board.setViewportSize(BOARD_1080);
  await waitForBoardConnected(board);

  const hostVideo = host.video();
  const boardVideo = board.video();
  const A = 'Anderson Family';
  const B = 'Bennett Family';
  const strip = board.getByTestId('board-status-strip');

  try {
    // ── Setup: teams, buzzer keys, questions, queue ──────────────────────────
    await openTab(host, 'Setup');
    await host.locator('#teamAName').fill(A);
    await host.locator('#teamBName').fill(B);
    await host.locator('#teamAKey').press('q');
    await host.locator('#teamBKey').press('p');
    await expect(boardTeamName(board, 'A')).toHaveText(A);
    await expect(boardTeamName(board, 'B')).toHaveText(B);
    await expect(board.getByTestId('board-idle')).toContainText(/Get ready to play/i);
    await reviewMoment(host, board, testInfo, '01-setup-connected');

    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet', 'feet']);
    await expect(host.getByTestId('queue-count')).toContainText('3 questions in queue');
    await reviewMoment(host, board, testInfo, '02-questions-queued', 'host');
    await openTab(host, 'Game Control');
    await expectPhase(host, 'SETUP');
    await reviewMoment(host, board, testInfo, '03-ready-to-start', 'host');

    // ── Round 1 (×1): Anderson play, two answers, three strikes, Bennett steal with an answer ──
    await host.getByTestId('load-next').click();
    await expectBoardPhase(board, 'QUESTION_LOADED');
    await expect(board.locator('.question-hidden')).toContainText(/4 answers on the board/i);
    await reviewMoment(host, board, testInfo, '04-round-1-question-loaded-hidden');
    await host.getByTestId('show-question').click();
    await expect(board.getByTestId('board-question')).toHaveText(SAMPLE.kitchen.text);
    await reviewMoment(host, board, testInfo, '05-round-1-question-shown');
    await host.getByTestId('open-buzzers').click();
    await expect(strip).toContainText(/Buzzers open/i);
    await reviewMoment(host, board, testInfo, '06-round-1-face-off-armed');
    await host.keyboard.press('q');
    await expect(board.locator('.side-panel.left .buzzed-emoji')).toBeVisible();
    await host.keyboard.press('p');
    await expect(strip).toContainText(new RegExp(`Buzzed first:\\s*${A}`, 'i'));
    await reviewMoment(host, board, testInfo, '07-round-1-face-off-winner');
    await reveal(host, 'Refrigerator');
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    await host.getByTestId('decision-play').click();
    await expect(strip).toContainText(new RegExp(`Playing:\\s*${A}`, 'i'));
    await expect(board.getByTestId('board-question')).toHaveText(SAMPLE.kitchen.text);
    await reviewMoment(host, board, testInfo, '08-round-1-play-decision');

    // A wrong reveal, taken back with Undo.
    await reveal(host, 'Microwave');
    await expect(boardBank(board)).toHaveText('50');
    await host.getByTestId('undo').click();
    await expect(boardBank(board)).toHaveText('45');
    await expect(boardTile(board, 3)).not.toContainText(/microwave/i);
    await host.keyboard.press('2');
    await expect(boardTile(board, 1)).toContainText(/stove/i);
    await expect(boardBank(board)).toHaveText('77');
    await reviewMoment(host, board, testInfo, '09-round-1-partially-revealed');

    for (let strike = 1; strike <= 3; strike += 1) {
      await addStrikes(host, 1);
      await expect(boardStrikes(board)).toHaveCount(strike);
      if (strike === 1) {
        await expect(board.getByTestId('strike-flash')).toBeVisible();
        await board.screenshot({ path: testInfo.outputPath('board-10-round-1-strike-flash.png') });
      }
      await expect(board.getByTestId('strike-flash')).toHaveCount(0, { timeout: 4_000 });
    }
    await expect(strip).toContainText(new RegExp(`Chance to steal:\\s*${B}`, 'i'));
    await reviewMoment(host, board, testInfo, '11-round-1-three-strikes-steal');
    await host.getByRole('button', { name: 'Steal with Sink', exact: true }).click();
    await expectPhase(host, 'ROUND_ENDED');
    await expect(boardScore(board, 'B')).toHaveText('95');
    await expect(board.getByTestId('board-round-result')).toContainText(
      new RegExp(`Steal!\\s*95 points to\\s*${B}`, 'i'),
    );
    await reviewMoment(host, board, testInfo, '12-round-1-awarded-round-over', 'both', 1_200);
    await host.getByTestId('reveal-all').click();
    await expect(board.locator('.flipper.revealed')).toHaveCount(4);
    await expect(boardScore(board, 'B')).toHaveText('95');
    await reviewMoment(host, board, testInfo, '13-round-1-remaining-answers-shown');

    // ── Round 2 (×2): Bennett buzz and pass, Anderson play, the steal misses ──
    await host.getByTestId('load-next').click();
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 2 of 3 · points ×2/);
    await expect(board.locator('.round-score-display .label')).toHaveText(/Round 2\s*·\s*Double points/i);
    await reviewMoment(host, board, testInfo, '14-round-2-next-round-hidden');
    await host.getByTestId('show-question').click();
    await host.getByTestId('open-buzzers').click();
    await host.keyboard.press('p');
    await expect(strip).toContainText(new RegExp(`Buzzed first:\\s*${B}`, 'i'));
    await host.getByTestId('decision-pass').click();
    await expect(strip).toContainText(new RegExp(`Passed · now playing:\\s*${A}`, 'i'));
    await reviewMoment(host, board, testInfo, '15-round-2-pass-decision');
    await reveal(host, 'Dog');
    await reveal(host, 'Cat');
    await expect(boardBank(board)).toHaveText('93');
    await addStrikes(host, 3);
    await expect(board.getByTestId('strike-flash')).toHaveCount(0, { timeout: 4_000 });
    await expect(strip).toContainText(new RegExp(`Chance to steal:\\s*${B}`, 'i'));
    await reviewMoment(host, board, testInfo, '16-round-2-steal-opportunity');
    await host.getByTestId('steal-missed').click();
    await expect(boardScore(board, 'A')).toHaveText('186');
    await expect(board.getByTestId('board-round-result')).toContainText(
      new RegExp(`No steal\\s*186 points to\\s*${A}\\s*93 × 2`, 'i'),
    );
    await reviewMoment(host, board, testInfo, '17-round-2-missed-steal');

    // Off the happy path: the board is refreshed and the host page is reloaded mid-game.
    await board.reload({ waitUntil: 'domcontentloaded' });
    await waitForBoardConnected(board);
    await expect(boardScore(board, 'A')).toHaveText('186');
    await expect(boardScore(board, 'B')).toHaveText('95');
    await expect(board.getByTestId('board-round-result')).toBeVisible();
    await host.reload();
    await expect(host.getByTestId('host-active')).toBeVisible();
    await expectPhase(host, 'ROUND_ENDED');
    await expect(hostScore(host, 'A')).toHaveText('186');
    await expect(boardScore(board, 'A')).toHaveText('186');
    await expect(board.getByTestId('board-question')).toHaveText(SAMPLE.pet.text);
    await reviewMoment(host, board, testInfo, '18-board-and-host-reload-recovered');

    // ── Round 3 (×3, final): Anderson sweep the board ────────────────────────
    await host.getByTestId('load-next').click();
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 3 of 3 · points ×3/);
    await host.getByTestId('show-question').click();
    await expect(board.getByTestId('board-question')).toHaveText(SAMPLE.feet.text);
    await host.getByTestId('open-buzzers').click();
    await host.keyboard.press('q');
    await host.getByTestId('decision-play').click();
    await reviewMoment(host, board, testInfo, '19-round-3-play', 'board');
    for (const [answer] of SAMPLE.feet.answers) {
      await reveal(host, answer);
      await host.waitForTimeout(450);
    }
    await expect(boardBank(board)).toHaveText('100');
    await expect(host.getByTestId('all-revealed-note')).toBeVisible();
    await expect(host.getByTestId('round-bank')).toContainText('× 3 = 300');
    await reviewMoment(host, board, testInfo, '20-round-3-board-swept');
    await host.getByTestId('award-points').click();
    await expectPhase(host, 'ROUND_ENDED');
    await expect(boardScore(board, 'A')).toHaveText('486');
    await reviewMoment(host, board, testInfo, '21-round-3-awarded');

    // ── Game over ────────────────────────────────────────────────────────────
    await expect(host.getByTestId('load-next')).toHaveCount(0);
    await host.getByTestId('finish-game').click();
    await expectPhase(host, 'GAME_OVER');
    await expect(board.getByTestId('board-winner')).toContainText(new RegExp(`Winner\\s*${A}`, 'i'));
    await expect(board.getByTestId('board-winner')).toContainText(/Final score 486 – 95/);
    await expect(host.getByTestId('game-over')).toContainText(`Winner: ${A}`);
    await expect(host.getByTestId('game-over')).toContainText(`Final score: ${A} 486 – 95 ${B}`);
    await reviewMoment(host, board, testInfo, '22-game-winner', 'both', 2_500);

    // The only dialog in the whole game was the browser's leave warning on the host reload.
    expect(dialogs).toEqual(['beforeunload']);
    expect(errors, errors.join('\n')).toEqual([]);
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
