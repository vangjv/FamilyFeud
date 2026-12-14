import { expect, test, type Page } from '@playwright/test';
import {
  HOST_DESKTOP,
  SAMPLE,
  addStrikes,
  boardBank,
  boardScore,
  boardStrikes,
  boardTeamName,
  boardTile,
  capture,
  expectBoardPhase,
  expectNoErrors,
  expectPhase,
  expectStrikes,
  hostScore,
  importSample,
  loadFromLibrary,
  openGame,
  openTab,
  reveal,
  startSampleRound,
  watchPage,
} from './support/game';

const KITCHEN = SAMPLE.kitchen.text;

interface BoardSample {
  mode: string | null;
  phase: string | null;
  connection: string | null;
  question: string | null;
  revealed: number;
  strikes: number;
  scoreA: string | null;
  scoreB: string | null;
  bank: string | null;
}

/**
 * Records what the audience can see on EVERY DOM mutation (and every 15 ms), so a
 * single blank or reset frame during a host reload / takeover cannot be missed.
 */
async function startBoardSampler(board: Page): Promise<void> {
  await board.evaluate(() => {
    const store: unknown[] = [];
    const text = (selector: string) => document.querySelector(selector)?.textContent?.trim() ?? null;
    const sample = () => {
      const main = document.querySelector('.board-main');
      store.push({
        mode: main?.getAttribute('data-mode') ?? null,
        phase: main?.getAttribute('data-phase') ?? null,
        connection: main?.getAttribute('data-connection') ?? null,
        question: text('[data-testid="board-question"]'),
        revealed: document.querySelectorAll('.flipper.revealed').length,
        strikes: document.querySelectorAll('.strike-symbol.active').length,
        scoreA: text('.side-panel.left .team-points'),
        scoreB: text('.side-panel.right .team-points'),
        bank: text('.round-score-display .value'),
      });
    };
    const observer = new MutationObserver(sample);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    const timer = setInterval(sample, 15);
    sample();
    Object.assign(window, {
      __boardSamples: store,
      __stopBoardSampler: () => {
        observer.disconnect();
        clearInterval(timer);
      },
    });
  });
}

async function stopBoardSampler(board: Page): Promise<BoardSample[]> {
  return board.evaluate(() => {
    const w = window as unknown as { __boardSamples: BoardSample[]; __stopBoardSampler: () => void };
    w.__stopBoardSampler();
    return w.__boardSamples;
  });
}

function distinct(samples: BoardSample[], ignore: (keyof BoardSample)[] = []): string[] {
  return [
    ...new Set(
      samples.map((sample) => {
        const copy: Partial<BoardSample> = { ...sample };
        for (const key of ignore) delete copy[key];
        return JSON.stringify(copy);
      }),
    ),
  ];
}

test.describe('host reload and second host tab', () => {
  test('a host reload mid-round restores the game and the board never blanks', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await openTab(host, 'Setup');
    await host.locator('#teamAName').fill('Lightning');
    await host.locator('#teamBName').fill('Thunder');
    await startSampleRound(game);
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 1);
    await host.getByTestId('score-input-B').fill('20');
    await host.getByTestId('score-update-B').click();
    await expect(boardScore(board, 'B')).toHaveText('20');
    await expect(board.getByTestId('strike-flash')).toHaveCount(0, { timeout: 4_000 });

    const expected: BoardSample = {
      mode: 'round',
      phase: 'PLAYING',
      connection: 'connected',
      question: KITCHEN,
      revealed: 1,
      strikes: 1,
      scoreA: '0',
      scoreB: '20',
      bank: '45',
    };
    await startBoardSampler(board);
    await host.reload();
    await expect(host.getByTestId('host-active')).toBeVisible();
    await expectPhase(host, 'PLAYING');
    // Let the restored host's first broadcasts land before reading the samples.
    await host.waitForTimeout(600);
    const samples = await stopBoardSampler(board);
    expect(samples.length).toBeGreaterThan(20);
    expect(distinct(samples)).toEqual([JSON.stringify(expected)]);
    expect(game.dialogs).toEqual(['beforeunload']);

    // The host console is exactly where it was, including the undo history.
    await expect(host.getByTestId('host-score-A')).toContainText('Lightning');
    await expect(host.getByTestId('host-score-A')).toContainText(/Playing/i);
    await expect(hostScore(host, 'B')).toHaveText('20');
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 1 of 3 · points ×1/);
    await expect(host.getByRole('button', { name: 'Revealed Refrigerator', exact: true })).toBeDisabled();
    await expect(host.getByTestId('round-bank')).toContainText('45');
    await expectStrikes(host, 1);
    await expect(host.getByTestId('undo-label')).toContainText('Set score: Thunder = 20');
    await capture(host, testInfo, 'host-restored-after-reload');
    await capture(board, testInfo, 'board-unchanged-through-host-reload');

    // …and it still drives the board, undo included.
    await reveal(host, 'Stove');
    await expect(boardBank(board)).toHaveText('77');
    await host.getByTestId('undo').click();
    await host.getByTestId('undo').click();
    await expect(boardBank(board)).toHaveText('45');
    await expect(boardScore(board, 'B')).toHaveText('0');
    await host.getByTestId('undo').click();
    await expect(boardStrikes(board)).toHaveCount(0);

    // Imported questions survive the reload as well.
    await openTab(host, 'Questions');
    await expect(host.getByTestId('library-count')).toContainText('1,833');
    expectNoErrors(game);
  });

  test('reloading the host during an open face-off closes the buzzers on both screens', async ({
    context,
  }) => {
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('open-buzzers').click();
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzers open/i);
    await expect(board.locator('.buzzer-icon-wrapper.pulsing')).toHaveCount(2);

    await host.reload();
    await expect(host.getByTestId('host-active')).toBeVisible();
    await expectPhase(host, 'FACE_OFF');
    await expect(host.getByTestId('buzzers-open')).toHaveCount(0);
    await expect(host.getByTestId('open-buzzers')).toContainText(/Re-open buzzers/);
    // The board must not go on announcing open buzzers that no longer listen.
    await expect(board.getByTestId('board-status-strip')).toHaveText(/^\s*Face-off\s*$/i);
    await expect(board.locator('.strip-lamp')).toHaveCount(0);
    await expect(board.locator('.buzzer-icon-wrapper.pulsing')).toHaveCount(0);
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await host.locator('body').click({ position: { x: 5, y: 5 } });
    await host.keyboard.press('a');
    await expectPhase(host, 'FACE_OFF');

    await host.getByTestId('open-buzzers').click();
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzers open/i);
    await host.keyboard.press('l');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team B/i);
    expectNoErrors(game);
  });

  test('a second host tab stands by without touching the board, and can take over the same game', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await startSampleRound(game);
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 1);
    await expect(board.getByTestId('strike-flash')).toHaveCount(0, { timeout: 4_000 });

    const expected: BoardSample = {
      mode: 'round',
      phase: 'PLAYING',
      connection: 'connected',
      question: KITCHEN,
      revealed: 1,
      strikes: 1,
      scoreA: '0',
      scoreB: '0',
      bank: '45',
    };
    await startBoardSampler(board);

    const second = await context.newPage();
    watchPage(second, 'second host', game.errors, game.dialogs);
    await second.setViewportSize(HOST_DESKTOP);
    await second.goto('/host');
    await expect(second.getByTestId('host-standby')).toBeVisible();
    await expect(second.getByTestId('host-standby')).toContainText(/open in another tab/i);
    await expect(second.getByTestId('host-active')).toHaveCount(0);
    await expect(second.getByTestId('next-step')).toHaveCount(0);
    await capture(second, testInfo, 'host-standby-1440x900');
    await second.setViewportSize({ width: 1280, height: 720 });
    await capture(second, testInfo, 'host-standby-1280x720');
    await second.setViewportSize(HOST_DESKTOP);
    await second.waitForTimeout(700);

    // The standby tab broadcast nothing: the board showed one state throughout.
    expect(distinct(await stopBoardSampler(board))).toEqual([JSON.stringify(expected)]);
    // The first tab is still the host.
    await expect(host.getByTestId('host-active')).toBeVisible();
    await reveal(host, 'Stove');
    await expect(boardBank(board)).toHaveText('77');

    // Take over: same game, same undo history, and the old tab steps down.
    await startBoardSampler(board);
    await second.getByTestId('host-take-over').click();
    await expect(second.getByTestId('host-active')).toBeVisible();
    await expect(host.getByTestId('host-standby')).toBeVisible();
    await expect(host.getByTestId('host-active')).toHaveCount(0);
    await expectPhase(second, 'PLAYING');
    await second.waitForTimeout(600);
    const during = await stopBoardSampler(board);
    expect(distinct(during)).toEqual([JSON.stringify({ ...expected, revealed: 2, bank: '77' })]);

    await expect(second.getByRole('button', { name: 'Revealed Stove', exact: true })).toBeDisabled();
    await expectStrikes(second, 1);
    await expect(second.getByTestId('undo-label')).toContainText('Reveal: Stove');
    await reveal(second, 'Sink');
    await expect(boardBank(board)).toHaveText('95');
    await second.getByTestId('undo').click();
    await second.getByTestId('undo').click();
    await expect(boardBank(board)).toHaveText('45');
    await expect(boardTile(board, 1)).not.toContainText(/stove/i);

    // Keys pressed in the tab that stepped down do nothing.
    await host.locator('body').click({ position: { x: 5, y: 5 } });
    await host.keyboard.press('1');
    await host.keyboard.press('s');
    await second.waitForTimeout(200);
    await expect(boardBank(board)).toHaveText('45');
    await expect(boardStrikes(board)).toHaveCount(1);

    // The first tab can take the game back.
    await host.getByTestId('host-take-over').click();
    await expect(host.getByTestId('host-active')).toBeVisible();
    await expect(second.getByTestId('host-standby')).toBeVisible();
    await expectPhase(host, 'PLAYING');
    await addStrikes(host, 1);
    await expect(boardStrikes(board)).toHaveCount(2);
    await expect(board.locator('.board-main')).toHaveAttribute('data-connection', 'connected');
    expectNoErrors(game);
  });
});

test.describe('buzzers', () => {
  test('typing buzzer characters into the name, search and score fields during an open face-off does not buzz', async ({
    context,
  }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();

    // Team name: "a" and "l" are both buzzer keys.
    await openTab(host, 'Setup');
    const name = host.locator('#teamAName');
    await name.fill('');
    await name.pressSequentially('Banana Llamas');
    await expect(name).toHaveValue('Banana Llamas');
    await expect(boardTeamName(board, 'A')).toHaveText('Banana Llamas');
    await expectBoardPhase(board, 'FACE_OFF');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzers open/i);

    // Library search.
    await openTab(host, 'Questions');
    const search = host.getByTestId('library-search');
    await search.pressSequentially('salad a la mode');
    await expect(search).toHaveValue('salad a la mode');
    await expectBoardPhase(board, 'FACE_OFF');
    await search.fill('');

    // Score override: make a digit the buzzer key, then type that digit into the field.
    await openTab(host, 'Setup');
    await host.locator('#teamAKey').press('5');
    await expect(host.locator('#teamAKey')).toHaveValue('5');
    await expectBoardPhase(board, 'FACE_OFF');
    await openTab(host, 'Game Control');
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    const score = host.getByTestId('score-input-A');
    await score.click();
    await score.press('Control+a');
    await score.pressSequentially('55');
    await expect(score).toHaveValue('55');
    await expectPhase(host, 'FACE_OFF');
    await expect(boardScore(board, 'A')).toHaveText('0');
    await score.press('Enter');
    await expect(boardScore(board, 'A')).toHaveText('55');
    await expectPhase(host, 'FACE_OFF');

    // Outside a field the very same key buzzes.
    await score.blur();
    await host.keyboard.press('5');
    await expectPhase(host, 'DECISION');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Banana Llamas/i);
    expectNoErrors(game);
  });

  test('a key held down through a reset cannot win the face-off again', async ({ context }) => {
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();

    await host.keyboard.down('a');
    await expectPhase(host, 'DECISION');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team A/i);

    // Team A keeps the key held while the host resets.
    await host.getByTestId('reset-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    await host.keyboard.down('a'); // auto-repeat
    await host.evaluate(() => {
      // A second physical keydown without a keyup in between (not flagged as repeat).
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true }));
    });
    await host.waitForTimeout(200);
    await expectPhase(host, 'FACE_OFF');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzers open/i);

    // The other team can still buzz while that key is stuck down.
    await host.keyboard.press('l');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team B/i);

    // Once released, the key works again.
    await host.getByTestId('reset-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    await host.keyboard.up('a');
    await host.keyboard.press('a');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team A/i);
    expectNoErrors(game);
  });

  test('a buzz is registered while the host is on the Questions tab', async ({ context }) => {
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();

    await openTab(host, 'Questions');
    await expect(host.getByTestId('next-step')).toHaveCount(0);
    await host.keyboard.press('l');
    await expectBoardPhase(board, 'DECISION');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team B/i);
    await expect(host.getByTestId('host-score-B')).toContainText(/Buzzed first/i);
    await host.keyboard.press('a');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team B/i);

    await openTab(host, 'Game Control');
    await expectPhase(host, 'DECISION');
    await expect(host.getByTestId('next-step-text')).toContainText('Buzzed first: Team B.');

    // Same on the Setup tab.
    await host.getByTestId('reset-buzzers').click();
    await openTab(host, 'Setup');
    await host.keyboard.press('a');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team A/i);
    expectNoErrors(game);
  });

  test('keys that cannot work as buzzers are rejected at setup', async ({ context }, testInfo) => {
    const game = await openGame(context);
    const { host } = game;
    await openTab(host, 'Setup');
    const keyA = host.locator('#teamAKey');
    const warning = host.getByTestId('buzzer-key-warning');

    for (const key of ['Enter', 'ArrowLeft', 'F2', 'Space', 'Backspace', 'CapsLock', 'Delete']) {
      await keyA.press(key);
      await expect(warning, `${key} must be rejected`).toBeVisible();
      await expect(warning).toContainText('The key is still "A".');
      await expect(keyA, `${key} must not replace the key`).toHaveValue('a');
      // A valid key clears the warning again, ready for the next attempt.
      await keyA.press('a');
      await expect(warning).toHaveCount(0);
    }

    // Modifier keys alone are not a choice, and the other team's key is refused.
    await keyA.press('Shift');
    await keyA.press('Control');
    await expect(keyA).toHaveValue('a');
    await expect(warning).toHaveCount(0);
    await keyA.press('l');
    await expect(warning).toBeVisible();
    await expect(keyA).toHaveValue('a');
    await capture(host, testInfo, 'host-setup-buzzer-key-warning');

    // Letters are stored lower-case, so Shift+Q and q are the same key.
    await keyA.press('Shift+Q');
    await expect(keyA).toHaveValue('q');
    await expect(host.getByTestId('buzzer-key-saved')).toContainText('Team A buzzes with "Q".');
    await host.locator('#teamBKey').press('q');
    await expect(warning).toBeVisible();
    await expect(host.locator('#teamBKey')).toHaveValue('l');

    // Tab and Escape still leave the field.
    await keyA.focus();
    await host.keyboard.press('Escape');
    await expect(keyA).not.toBeFocused();
    await keyA.focus();
    await host.keyboard.press('Tab');
    await expect(keyA).not.toBeFocused();
    await expect(keyA).toHaveValue('q');

    // The accepted key really buzzes.
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toContainText(/Buzzers open/);
    await host.keyboard.press('a');
    await expectPhase(host, 'FACE_OFF');
    await host.keyboard.press('q');
    await expectPhase(host, 'DECISION');
    expectNoErrors(game);
  });
});

test.describe('score override', () => {
  test('rejects empty, decimal, negative and huge values, and the board never shows a blank score', async ({
    context,
  }, testInfo) => {
    const game = await openGame(context);
    const { host, board } = game;
    const input = host.getByTestId('score-input-A');
    const set = host.getByTestId('score-update-A');
    const error = host.getByTestId('score-error-A');

    await input.fill('25');
    await set.click();
    await expect(boardScore(board, 'A')).toHaveText('25');
    await expect(error).toHaveCount(0);

    for (const bad of ['', '12.5', '-3', '100000', '1e3']) {
      await input.fill(bad);
      await set.click();
      await expect(error, `"${bad}" must be rejected`).toContainText('whole number from 0 to 99999');
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      await expect(input).toHaveValue(bad);
      await expect(boardScore(board, 'A'), `board score after "${bad}"`).toHaveText('25');
      await expect(hostScore(host, 'A')).toHaveText('25');
    }
    await capture(host, testInfo, 'host-score-override-rejected');
    expect(await board.locator('.team-points').allInnerTexts()).toEqual(['25', '0']);

    // Enter submits; the limits themselves are accepted.
    await input.fill('99999');
    await input.press('Enter');
    await expect(error).toHaveCount(0);
    await expect(boardScore(board, 'A')).toHaveText('99999');
    await host.getByTestId('score-adjust-A-1').click();
    await expect(boardScore(board, 'A')).toHaveText('99999');
    await input.fill('0');
    await set.click();
    await expect(boardScore(board, 'A')).toHaveText('0');
    await host.getByTestId('score-adjust-A--1').click();
    await expect(boardScore(board, 'A')).toHaveText('0');

    // A value being typed is not wiped by an unrelated state change.
    const inputB = host.getByTestId('score-input-B');
    await inputB.fill('77');
    await host.getByTestId('score-adjust-A-10').click();
    await expect(boardScore(board, 'A')).toHaveText('10');
    await expect(inputB).toHaveValue('77');
    await expect(boardScore(board, 'B')).toHaveText('0');
    await host.getByTestId('score-update-B').click();
    await expect(boardScore(board, 'B')).toHaveText('77');
    expectNoErrors(game);
  });
});
