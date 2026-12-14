import { expect, test, type Page } from '@playwright/test';
import {
  CONFIRM_GUARD_MS,
  SAMPLE,
  STRIKE_DEBOUNCE_MS,
  addStrikes,
  award,
  boardBank,
  boardScore,
  boardStrikes,
  boardTile,
  capture,
  confirmStep,
  expectBoardPhase,
  expectNoErrors,
  expectPhase,
  expectStrikes,
  faceOff,
  hostScore,
  importSample,
  loadFromLibrary,
  openGame,
  openTab,
  queueSamples,
  reveal,
  revealButton,
  startSampleRound,
} from './support/game';

const KITCHEN = SAMPLE.kitchen.text;

async function undo(host: Page, expectedLabel: string | RegExp): Promise<void> {
  await expect(host.getByTestId('undo-label')).toContainText(expectedLabel);
  await host.getByTestId('undo').click();
}

test.describe('undo', () => {
  test('undoes a reveal, a strike, the third strike and its steal, and an award', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;

    await expect(host.getByTestId('undo')).toBeDisabled();
    await expect(host.getByTestId('undo-label')).toHaveCount(0);
    await startSampleRound(game);

    // Reveal → undo: the tile turns back, the bank empties, the answer leaves the board DOM.
    await reveal(host, 'Refrigerator');
    await expect(boardBank(board)).toHaveText('45');
    await capture(host, testInfo, 'host-undo-label');
    await undo(host, 'Reveal: Refrigerator');
    await expect(revealButton(host, 'Refrigerator')).toBeEnabled();
    await expect(host.getByTestId('round-bank')).toContainText('0');
    await expect(boardBank(board)).toHaveText('0');
    await expect(boardTile(board, 0).locator('.flipper')).not.toHaveClass(/revealed/);
    await expect(boardTile(board, 0)).not.toContainText(/refrigerator/i);

    // Strike → undo: no strike left, and undoing never flashes an X on the board.
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 1);
    await expect(boardStrikes(board)).toHaveCount(1);
    await expect(board.getByTestId('strike-flash')).toHaveCount(0, { timeout: 4_000 });
    await undo(host, 'Strike 1');
    await expectStrikes(host, 0);
    await expect(boardStrikes(board)).toHaveCount(0);
    await expect(board.getByTestId('strike-flash')).toHaveCount(0);

    // Third strike → steal → undo: back to two strikes with the same team playing.
    await addStrikes(host, 3);
    await expectPhase(host, 'STEAL');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Chance to steal:\s*Team B/i);
    await undo(host, 'Strike 3');
    await expectPhase(host, 'PLAYING');
    await expectStrikes(host, 2);
    await expect(boardStrikes(board)).toHaveCount(2);
    await expect(board.getByTestId('board-status-strip')).toContainText(/Playing:\s*Team A/i);
    await expect(host.getByTestId('add-strike')).toBeEnabled();

    // Award → undo: the score comes back off and the round is live again.
    await award(host);
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expect(board.getByTestId('board-round-result')).toBeVisible();
    await undo(host, 'Award 45 to Team A');
    await expectPhase(host, 'PLAYING');
    await expectBoardPhase(board, 'PLAYING');
    await expect(boardScore(board, 'A')).toHaveText('0');
    await expect(hostScore(host, 'A')).toHaveText('0');
    await expect(board.getByTestId('board-round-result')).toHaveCount(0);
    await expect(boardBank(board)).toHaveText('45');
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    await expect(host.getByTestId('award-points')).toContainText('Award 45 to Team A');

    // A steal resolution is undoable too, and the round can then be resolved the other way.
    await host.waitForTimeout(STRIKE_DEBOUNCE_MS + 60);
    await addStrikes(host, 1);
    await host.getByTestId('steal-missed').click();
    await expect(boardScore(board, 'A')).toHaveText('45');
    await undo(host, /Missed steal: 45 to Team A/);
    await expectPhase(host, 'STEAL');
    await expect(boardScore(board, 'A')).toHaveText('0');
    await host.getByTestId('steal-success').click();
    await expect(boardScore(board, 'B')).toHaveText('45');
    await expect(boardScore(board, 'A')).toHaveText('0');
    expectNoErrors(game);
  });

  test('undoing a buzz returns to a closed face-off that the host re-opens', async ({ context }) => {
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('open-buzzers').click();
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzers open/i);
    await host.keyboard.press('l');
    await expectPhase(host, 'DECISION');

    await undo(host, 'Buzz: Team B');
    await expectPhase(host, 'FACE_OFF');
    // Neither screen claims the buzzers are open, and a key press does nothing.
    await expect(host.getByTestId('buzzers-open')).toHaveCount(0);
    await expect(host.getByTestId('next-step-text')).toContainText(/buzzers are closed/i);
    await expect(board.getByTestId('board-status-strip')).toHaveText(/^\s*Face-off\s*$/i);
    await expect(board.locator('.strip-lamp')).toHaveCount(0);
    await expect(board.locator('.buzzer-icon-wrapper.pulsing')).toHaveCount(0);
    await host.keyboard.press('a');
    await expectPhase(host, 'FACE_OFF');

    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzers open/i);
    await expect(board.locator('.buzzer-icon-wrapper.pulsing')).toHaveCount(2);
    await host.keyboard.press('a');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team A/i);
    expectNoErrors(game);
  });
});

test.describe('corrections', () => {
  test('hide answer, remove strike, switch playing team and give control fix a live round', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);

    // Give control by hand: no buzz needed, and the other team can be chosen instead.
    await host.getByTestId('give-control-B').click();
    await expectPhase(host, 'DECISION');
    await expect(board.getByTestId('board-status-strip')).toContainText(/In control:\s*Team B/i);
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await expect(host.getByTestId('give-control-B')).toBeDisabled();
    await host.getByTestId('give-control-A').click();
    await expect(board.getByTestId('board-status-strip')).toContainText(/In control:\s*Team A/i);
    await host.getByTestId('decision-play').click();
    await expect(board.getByTestId('board-status-strip')).toContainText(/Playing:\s*Team A/i);

    // Hide a wrongly revealed answer: bank goes back down and the text leaves the board.
    await reveal(host, 'Refrigerator');
    await reveal(host, 'Sink');
    await expect(boardBank(board)).toHaveText('63');
    await host.getByRole('button', { name: 'Hide Sink', exact: true }).click();
    await expect(revealButton(host, 'Sink')).toBeEnabled();
    await expect(host.getByTestId('round-bank')).toContainText('45');
    await expect(boardBank(board)).toHaveText('45');
    await expect(boardTile(board, 2).locator('.flipper')).not.toHaveClass(/revealed/);
    await expect(boardTile(board, 2)).not.toContainText(/sink/i);
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);

    // Remove a strike, including the third one (which cancels the steal).
    await expect(host.getByTestId('remove-strike')).toBeDisabled();
    await addStrikes(host, 2);
    await host.getByTestId('remove-strike').click();
    await expectStrikes(host, 1);
    await expect(boardStrikes(board)).toHaveCount(1);
    await addStrikes(host, 2);
    await expectPhase(host, 'STEAL');
    await host.getByTestId('remove-strike').click();
    await expectPhase(host, 'PLAYING');
    await expectStrikes(host, 2);
    await expect(boardStrikes(board)).toHaveCount(2);
    await expect(board.getByTestId('board-status-strip')).toContainText(/Playing:\s*Team A/i);

    // Switch the playing team without touching the bank or strikes.
    await host.getByTestId('switch-playing-team').click();
    await expect(host.getByTestId('next-step-text')).toContainText('Playing: Team B.');
    await expect(host.getByTestId('host-score-B')).toContainText(/Playing/i);
    await expect(board.getByTestId('board-status-strip')).toContainText(/now playing:\s*Team B/i);
    await expect(boardBank(board)).toHaveText('45');
    await expect(boardStrikes(board)).toHaveCount(2);
    await capture(host, testInfo, 'host-corrections-panel');
    await expect(host.getByTestId('award-points')).toContainText('Award 45 to Team B');
    await award(host);
    await expect(boardScore(board, 'B')).toHaveText('45');
    await expect(boardScore(board, 'A')).toHaveText('0');

    // The panel folds away and comes back.
    await host.getByTestId('corrections-toggle').click();
    await expect(host.getByTestId('remove-strike')).toHaveCount(0);
    await host.getByTestId('corrections-toggle').click();
    await expect(host.getByTestId('remove-strike')).toBeVisible();
    expectNoErrors(game);
  });

  test('discarding a question asks first and does not consume the round', async ({ context }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet']);
    await openTab(host, 'Game Control');
    await expect(host.getByTestId('discard-question')).toBeDisabled();

    await host.getByTestId('load-next').click();
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 1 of 3 · points ×1/);
    await expect(host.getByTestId('queue-count')).toContainText('1 question in queue');
    await faceOff(host);
    await reveal(host, 'Refrigerator');

    // Cancel (button and Escape) leaves everything alone.
    await host.getByTestId('discard-question').click();
    await expect(host.getByTestId('step-confirm-message')).toContainText(/Discard this question\?/);
    await host.getByTestId('step-confirm-cancel').click();
    await expect(host.getByTestId('step-confirm-yes')).toHaveCount(0);
    await host.getByTestId('discard-question').click();
    await expect(host.getByTestId('step-confirm-yes')).toBeFocused();
    await host.keyboard.press('Escape');
    await expect(host.getByTestId('step-confirm-yes')).toHaveCount(0);
    await expectPhase(host, 'PLAYING');

    // A double-click cannot run straight through the confirmation.
    const elapsed = await host.evaluate(async () => {
      const started = performance.now();
      document.querySelector<HTMLElement>('[data-testid="discard-question"]')!.click();
      for (;;) {
        const yes = document.querySelector<HTMLElement>('[data-testid="step-confirm-yes"]');
        if (yes) {
          yes.click();
          return performance.now() - started;
        }
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    });
    expect(elapsed).toBeLessThan(CONFIRM_GUARD_MS);
    await expect(host.getByTestId('step-confirm-yes')).toBeVisible();
    await expectPhase(host, 'PLAYING');

    await confirmStep(host);
    await expectPhase(host, 'SETUP');
    await expect(board.locator('.board-main')).toHaveAttribute('data-mode', 'idle');
    await expect(boardScore(board, 'A')).toHaveText('0');
    // The round was not used up: still round 1 at ×1, and the question is back at the front.
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 1 of 3 · points ×1/);
    await expect(host.getByTestId('queue-count')).toContainText('2 questions in queue');
    await host.getByTestId('load-next').click();
    await expect(host.locator('app-answer-control-panel .question-text')).toHaveText(KITCHEN);
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 1 of 3 · points ×1/);
    await expect(board.locator('.round-score-display .label')).toHaveText(/^\s*Round 1\s*$/i);
    // The reloaded question starts clean.
    await expect(board.locator('.flipper.revealed')).toHaveCount(0);

    // Discard is also an undo step, and a scored round cannot be discarded.
    await faceOff(host);
    await reveal(host, 'Refrigerator');
    await award(host);
    await expect(host.getByTestId('discard-question')).toBeDisabled();
    await host.getByTestId('load-next').click();
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 2 of 3 · points ×2/);
    await host.getByTestId('discard-question').click();
    await confirmStep(host);
    await expectPhase(host, 'BETWEEN_ROUNDS');
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 2 of 3 · points ×2/);
    await expect(boardScore(board, 'A')).toHaveText('45');
    await host.getByTestId('undo').click();
    await expectPhase(host, 'QUESTION_LOADED');
    await expect(host.locator('app-answer-control-panel .question-text')).toHaveText(SAMPLE.pet.text);
    expectNoErrors(game);
  });
});

test.describe('steal and round over', () => {
  test('steal with an answer, a missed steal and a steal without an answer score correctly', async ({
    context,
  }, testInfo) => {
    test.setTimeout(120_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet', 'feet']);
    await openTab(host, 'Game Control');

    // Round 1 (×1): Team B steals WITH the answer — it is revealed and banked too.
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 3);
    await expect(revealButton(host, 'Stove')).toHaveCount(0);
    await host.getByRole('button', { name: 'Steal with Stove', exact: true }).click();
    await expectPhase(host, 'ROUND_ENDED');
    await expect(boardScore(board, 'B')).toHaveText('77');
    await expect(boardScore(board, 'A')).toHaveText('0');
    await expect(boardTile(board, 1)).toContainText(/stove/i);
    await expect(boardBank(board)).toHaveText('77');
    await expect(board.getByTestId('board-round-result')).toContainText(/Steal!\s*77 points to\s*Team B/i);
    await expect(board.locator('.side-panel.right .team-tag')).toHaveText('+77');
    await expect(host.getByTestId('round-result')).toHaveText('Points to Team B: 77 · stolen');
    await capture(board, testInfo, 'board-steal-with-answer');

    // Round 2 (×2): the steal misses, the playing team keeps the doubled bank.
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Dog');
    await addStrikes(host, 3);
    await expect(host.getByTestId('steal-missed')).toContainText('Steal missed — Team A: 130');
    await host.getByTestId('steal-missed').click();
    await expect(boardScore(board, 'A')).toHaveText('130');
    await expect(boardScore(board, 'B')).toHaveText('77');
    await expect(board.getByTestId('board-round-result')).toContainText(/No steal\s*130 points to\s*Team A\s*65 × 2/i);
    await expect(host.getByTestId('round-result')).toHaveText('Points to Team A: 130 (65 × 2) · steal missed');
    await capture(board, testInfo, 'board-steal-missed-double-points');

    // Round 3 (×3, final): the steal is accepted without an answer on the list.
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Shoes');
    await addStrikes(host, 3);
    await host.getByTestId('steal-success').click();
    await expect(host.getByTestId('step-confirm-message')).toContainText(
      /Final round, and 3 answers are still hidden\. Steal succeeded — Team B takes 174 points\?/,
    );
    await confirmStep(host);
    await expectPhase(host, 'ROUND_ENDED');
    await expect(boardScore(board, 'B')).toHaveText('251');
    await expect(boardScore(board, 'A')).toHaveText('130');
    await expect(board.locator('.flipper.revealed')).toHaveCount(1);
    await expect(board.getByTestId('board-round-result')).toContainText(/Steal!\s*174 points to\s*Team B/i);
    expectNoErrors(game);
  });

  test('a scored round stays up: non-scoring reveals, reveal all, then an explicit next step', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet']);
    await openTab(host, 'Game Control');
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 1);
    await award(host);

    // Everything about the round is still on the board, plus who got the points.
    await expectBoardPhase(board, 'ROUND_ENDED');
    await expect(board.locator('.board-main')).toHaveAttribute('data-mode', 'round');
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await expect(board.getByTestId('board-round-result')).toContainText(/45 points to\s*Team A/i);
    await expect(board.getByTestId('board-status-strip')).toHaveCount(0);
    await expect(boardStrikes(board)).toHaveCount(1);
    await expect(board.locator('.side-panel.left .team-tag')).toHaveText('+45');
    await expect(host.getByTestId('round-over')).toContainText(/Reveal the remaining answers/);
    await expect(host.getByTestId('round-over-reveal-note')).toBeVisible();
    await expect(host.getByTestId('add-strike')).toBeDisabled();
    await capture(host, testInfo, 'host-round-over');
    await capture(board, testInfo, 'board-round-over');

    // A reveal now only shows the tile: no score, no bank change.
    await reveal(host, 'Stove');
    await expect(boardTile(board, 1)).toContainText(/stove/i);
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expect(boardScore(board, 'B')).toHaveText('0');
    await expect(boardBank(board)).toHaveText('45');
    await expect(host.getByTestId('round-bank')).toContainText('45');
    await expect(host.getByTestId('round-result')).toHaveText('Points to Team A: 45');
    await host.getByRole('button', { name: 'Hide Stove', exact: true }).click();
    await expect(boardTile(board, 1)).not.toContainText(/stove/i);
    await expect(boardScore(board, 'A')).toHaveText('45');

    await host.getByTestId('reveal-all').click();
    await expect(board.locator('.flipper.revealed')).toHaveCount(4);
    for (const [index, [answer, points]] of SAMPLE.kitchen.answers.entries()) {
      await expect(boardTile(board, index)).toContainText(new RegExp(answer, 'i'));
      await expect(boardTile(board, index).locator('.answer-points')).toHaveText(String(points));
    }
    await expect(host.getByTestId('reveal-all')).toHaveCount(0);
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expect(boardBank(board)).toHaveText('45');
    await expect(host.getByTestId('round-over')).toContainText(/Load the next question when you are ready/);
    await capture(board, testInfo, 'board-round-over-all-revealed');

    // Moving on is explicit, and the next question arrives hidden and clean.
    await host.getByTestId('load-next').click();
    await expectPhase(host, 'QUESTION_LOADED');
    await expect(board.getByTestId('board-round-result')).toHaveCount(0);
    await expect(board.getByTestId('board-question')).toHaveCount(0);
    await expect(board.locator('.flipper.revealed')).toHaveCount(0);
    await expect(boardStrikes(board)).toHaveCount(0);
    await expect(boardBank(board)).toHaveText('0');
    await expect(boardScore(board, 'A')).toHaveText('45');
    expectNoErrors(game);
  });

  test('ending the final round with hidden answers, or awarding an empty bank, needs a second click', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet']);
    await openTab(host, 'Setup');
    await host.getByTestId('max-rounds').selectOption('2');
    await openTab(host, 'Game Control');

    // Round 1: an empty bank asks before awarding nothing; a state change drops the question.
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await expect(host.getByTestId('award-points')).toContainText('Award 0 to Team A');
    await host.getByTestId('award-points').click();
    await expect(host.getByTestId('step-confirm-message')).toContainText(
      'The bank is empty. End the round and award 0 points to Team A?',
    );
    await host.getByTestId('step-confirm-cancel').click();
    await expectPhase(host, 'PLAYING');
    await host.getByTestId('award-points').click();
    await expect(host.getByTestId('step-confirm-yes')).toBeVisible();
    await host.keyboard.press('s');
    await expectStrikes(host, 1);
    await expect(host.getByTestId('step-confirm-yes')).toHaveCount(0);
    // With points in the bank a normal round needs no confirmation.
    await reveal(host, 'Refrigerator');
    await award(host);
    await expect(boardScore(board, 'A')).toHaveText('45');

    // Round 2 is the final round: ending it with answers hidden asks first.
    await host.getByTestId('load-next').click();
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 2 of 2 · points ×2/);
    await faceOff(host);
    await reveal(host, 'Dog');
    await host.getByTestId('award-points').click();
    await expect(host.getByTestId('step-confirm-message')).toContainText(
      'Final round, and 3 answers are still hidden. Award 130 points to Team A and end the round?',
    );
    await capture(host, testInfo, 'host-final-round-confirm');
    await host.getByTestId('step-confirm-cancel').click();
    await expectPhase(host, 'PLAYING');

    // An impatient second click inside the guard window does nothing. Both clicks are
    // dispatched inside the page so the gap between them does not depend on how fast the
    // test runner is (tracing and video make runner-side clicks slower than the guard).
    await expect(host.getByTestId('award-points')).toBeEnabled();
    const gapMs = await host.evaluate(async () => {
      const find = (id: string) =>
        document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
      const started = performance.now();
      find('award-points')!.click();
      while (!find('step-confirm-yes')) {
        if (performance.now() - started > 300) return -1;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      find('step-confirm-yes')!.click();
      return performance.now() - started;
    });
    expect(gapMs, 'confirmation should render within the guard window').toBeGreaterThanOrEqual(0);
    expect(gapMs).toBeLessThan(300);
    await host.waitForTimeout(100);
    await expect(host.getByTestId('step-confirm-yes')).toBeVisible();
    await expectPhase(host, 'PLAYING');
    await host.getByTestId('step-confirm-cancel').click();
    await expectPhase(host, 'PLAYING');
    await expect(boardScore(board, 'A')).toHaveText('45');

    await host.getByTestId('award-points').click();
    await host.keyboard.press('Escape');
    await expect(host.getByTestId('step-confirm-yes')).toHaveCount(0);
    await expectPhase(host, 'PLAYING');

    // With every answer up there is nothing to protect, so no confirmation.
    await reveal(host, 'Cat');
    await reveal(host, 'Fish');
    await reveal(host, 'Bird');
    await expect(host.getByTestId('all-revealed-note')).toContainText(/Every answer is revealed/);
    await expect(host.getByTestId('add-strike')).toBeDisabled();
    await host.getByTestId('award-points').click();
    await expectPhase(host, 'ROUND_ENDED');
    await expect(host.getByTestId('step-confirm-yes')).toHaveCount(0);
    await expect(boardScore(board, 'A')).toHaveText('245');
    await expect(host.getByTestId('finish-game')).toBeVisible();
    expectNoErrors(game);
  });
});

test.describe('strikes and shortcuts', () => {
  test('a double-click on Add Strike adds exactly one strike', async ({ context }) => {
    const game = await openGame(context);
    const { host, board } = game;
    await startSampleRound(game);

    await host.getByTestId('add-strike').dblclick();
    await expectStrikes(host, 1);
    await expect(boardStrikes(board)).toHaveCount(1);
    await host.waitForTimeout(STRIKE_DEBOUNCE_MS + 100);
    await expectStrikes(host, 1);
    await expect(boardStrikes(board)).toHaveCount(1);
    await expectPhase(host, 'PLAYING');

    // A deliberate second strike still works, and three rapid clicks cannot skip to a steal.
    await host.getByTestId('add-strike').click();
    await expectStrikes(host, 2);
    await host.waitForTimeout(STRIKE_DEBOUNCE_MS + 60);
    await host.getByTestId('add-strike').click({ clickCount: 3 });
    await expectStrikes(host, 3);
    await expect(boardStrikes(board)).toHaveCount(3);
    await expectPhase(host, 'STEAL');
    expectNoErrors(game);
  });

  test('a wrong face-off answer flashes an X without costing a strike', async ({ context }) => {
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await expect(host.getByTestId('face-off-miss')).toBeDisabled();
    await host.getByTestId('open-buzzers').click();
    await host.keyboard.press('a');

    await host.getByTestId('face-off-miss').click();
    await expect(board.getByTestId('face-off-miss-flash')).toBeVisible();
    await expect(host.getByTestId('face-off-misses')).toHaveText('Misses: 1');
    await expectStrikes(host, 0);
    await expect(boardStrikes(board)).toHaveCount(0);
    await expect(board.getByTestId('face-off-miss-flash')).toHaveCount(0, { timeout: 4_000 });

    // The other team gets the chance: hand control over and play on with no strikes.
    await host.getByTestId('give-control-B').click();
    await host.getByTestId('decision-play').click();
    await expectStrikes(host, 0);
    await expect(board.getByTestId('board-status-strip')).toContainText(/Playing:\s*Team B/i);
    expectNoErrors(game);
  });

  test('keyboard shortcuts reveal, strike and undo — but not while typing, and never on a buzzer key', async ({
    context,
  }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await startSampleRound(game);
    await expect(host.getByTestId('shortcut-legend')).toContainText(/1\s*–\s*8\s*reveal/);
    await expect(host.getByTestId('shortcut-legend')).toContainText(/S\s*X\s*strike/);
    await expect(host.getByTestId('shortcut-legend')).toContainText(/Z\s*undo/);

    // 1–8 reveal in board order.
    await host.keyboard.press('2');
    await expect(boardTile(board, 1)).toContainText(/stove/i);
    await expect(boardBank(board)).toHaveText('32');
    await host.keyboard.press('2');
    await expect(boardBank(board)).toHaveText('32');
    await host.keyboard.press('7');
    await expect(board.locator('.flipper.revealed')).toHaveCount(1);

    // S and X strike; Z undoes.
    await host.keyboard.press('s');
    await expectStrikes(host, 1);
    await host.waitForTimeout(STRIKE_DEBOUNCE_MS + 60);
    await host.keyboard.press('x');
    await expectStrikes(host, 2);
    await expect(boardStrikes(board)).toHaveCount(2);
    await host.keyboard.press('z');
    await expectStrikes(host, 1);
    await host.keyboard.press('Control+z');
    await expectStrikes(host, 0);
    await host.keyboard.press('z');
    await expect(boardTile(board, 1)).not.toContainText(/stove/i);
    await expect(boardBank(board)).toHaveText('0');

    // Typing in a field never triggers a shortcut.
    const scoreInput = host.getByTestId('score-input-A');
    await scoreInput.click();
    await scoreInput.fill('');
    await host.keyboard.type('12');
    await expect(scoreInput).toHaveValue('12');
    await expect(board.locator('.flipper.revealed')).toHaveCount(0);
    await expectStrikes(host, 0);
    await expectPhase(host, 'PLAYING');
    await scoreInput.fill('0');
    await scoreInput.blur();

    // Shortcuts are off on the other tabs.
    await openTab(host, 'Questions');
    await host.getByRole('tab', { name: /Questions/i }).focus();
    await host.keyboard.press('1');
    await host.keyboard.press('s');
    await openTab(host, 'Game Control');
    await expect(board.locator('.flipper.revealed')).toHaveCount(0);
    await expectStrikes(host, 0);

    // A buzzer key is never a shortcut: with S and 1 as buzzer keys they stop striking / revealing.
    await openTab(host, 'Setup');
    await host.locator('#teamAKey').press('s');
    await host.locator('#teamBKey').press('1');
    await expect(host.locator('#teamAKey')).toHaveValue('s');
    await expect(host.locator('#teamBKey')).toHaveValue('1');
    await openTab(host, 'Game Control');
    await host.getByRole('tab', { name: /Game Control/i }).focus();
    await expect(host.getByTestId('shortcut-legend')).not.toContainText(/S\s*X\s*strike/);
    await expect(host.getByTestId('shortcut-legend')).toContainText(/X\s*strike/);
    await host.keyboard.press('s');
    await host.keyboard.press('1');
    await host.waitForTimeout(150);
    await expectStrikes(host, 0);
    await expect(board.locator('.flipper.revealed')).toHaveCount(0);
    await host.keyboard.press('x');
    await expectStrikes(host, 1);
    await host.keyboard.press('2');
    await expect(boardTile(board, 1)).toContainText(/stove/i);

    // …and in the next face-off those same keys buzz.
    await award(host);
    await queueSamples(host, ['pet']);
    await openTab(host, 'Game Control');
    await host.getByTestId('load-next').click();
    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    await host.keyboard.press('1');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team B/i);
    await expect(board.locator('.flipper.revealed')).toHaveCount(0);
    expectNoErrors(game);
  });
});
