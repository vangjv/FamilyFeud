import { expect, test, type Page } from '@playwright/test';
import {
  BOARD_4K,
  HOST_LAPTOP,
  SAMPLE,
  award,
  boardScore,
  boardTeamName,
  capture,
  expectBoardFits,
  expectBoardPhase,
  expectNoErrors,
  expectPhase,
  faceOff,
  hostScore,
  importSample,
  openGame,
  openTab,
  queueSamples,
  reveal,
} from './support/game';

/** Second step of a danger-zone action; the buttons live only on the Setup tab. */
async function dangerAction(
  host: Page,
  id: 'new-game' | 'new-game-fresh' | 'end-game-now' | 'reset-everything',
): Promise<void> {
  await openTab(host, 'Setup');
  await host.getByTestId(id).click();
  await expect(host.getByTestId('danger-zone').getByTestId('confirm-cancel')).toBeFocused();
  await host.getByTestId(`${id}-confirm`).click();
  await expect(host.getByTestId(`${id}-confirm`)).toHaveCount(0);
}

test.describe('rounds and game end', () => {
  test('a drawn game offers a sudden-death tiebreak at single points that decides the winner', async ({
    context,
  }, testInfo) => {
    test.setTimeout(120_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet', 'feet']);
    await openTab(host, 'Setup');
    await host.getByTestId('max-rounds').selectOption('1');
    await openTab(host, 'Game Control');
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 1 of 1 · points ×1/);

    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Refrigerator');
    await award(host, { confirm: true });
    await expect(host.getByTestId('start-tiebreak')).toHaveCount(0);
    await expect(host.getByTestId('finish-game')).toHaveText(/Finish game/);

    // Level the scores: now the host can break the tie or settle for a draw.
    await host.getByTestId('score-input-B').fill('45');
    await host.getByTestId('score-update-B').click();
    await expect(host.getByTestId('round-over')).toContainText(/scores are level/i);
    await expect(host.getByTestId('start-tiebreak')).toBeVisible();
    await expect(host.getByTestId('finish-game')).toHaveText(/Finish as a draw/);
    await expect(host.getByTestId('load-next')).toHaveCount(0);

    await host.getByTestId('finish-game').click();
    await expectPhase(host, 'GAME_OVER');
    await expect(board.getByTestId('board-winner')).toContainText(/Game over\s*It’s a draw/i);
    await expect(board.getByTestId('board-winner')).toContainText(/Final score 45 – 45/);
    await expect(host.getByTestId('game-over')).toContainText('The game is a draw');
    await expect(board.locator('.score-container.is-highlight')).toHaveCount(0);
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-draw-1920x1080');
    await capture(host, testInfo, 'host-draw-1440x900');
    await host.setViewportSize(HOST_LAPTOP);
    await expect(host.getByTestId('start-tiebreak')).toBeInViewport({ ratio: 1 });
    await capture(host, testInfo, 'host-draw-1280x720');
    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize(BOARD_4K);
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-draw-3840x2160');
    await board.setViewportSize({ width: 1920, height: 1080 });

    // The tiebreak is available from the draw screen as well.
    await host.getByTestId('start-tiebreak').click();
    await expectPhase(host, 'BETWEEN_ROUNDS');
    await expect(host.getByTestId('round-rules')).toHaveText(/Sudden-death tiebreak · points ×1/);
    await expect(board.getByTestId('board-idle')).toContainText(/Tiebreak coming up\s*Sudden death/i);
    await capture(board, testInfo, 'board-tiebreak-coming-up');
    await openTab(host, 'Setup');
    await expect(host.getByTestId('max-rounds')).toBeDisabled();
    await expect(host.getByTestId('max-rounds-locked')).toContainText(/cannot change during a tiebreak/);
    await openTab(host, 'Game Control');

    await host.getByTestId('load-next').click();
    await expect(board.locator('.round-score-display .label')).toHaveText(/Tiebreak\s*·\s*Sudden death/i);
    await faceOff(host, { buzz: 'l' });
    await reveal(host, 'Dog');
    // Single points, even though this is the second question of the game.
    await expect(host.getByTestId('award-points')).toContainText('Award 65 to Team B');
    await capture(board, testInfo, 'board-tiebreak-round');
    await capture(host, testInfo, 'host-tiebreak-round');
    await award(host, { confirm: true });
    await expect(boardScore(board, 'B')).toHaveText('110');
    await expect(host.getByTestId('start-tiebreak')).toHaveCount(0);
    await expect(host.getByTestId('load-next')).toHaveCount(0);
    await host.getByTestId('finish-game').click();
    await expect(board.getByTestId('board-winner')).toContainText(/Winner\s*Team B/i);
    await expect(board.getByTestId('board-winner')).toContainText(/Final score 45 – 110/);
    await expect(board.locator('.side-panel.right .score-container')).toHaveClass(/is-highlight/);
    await expect(host.getByTestId('game-over')).toContainText('Winner: Team B');
    expectNoErrors(game);
  });

  test('the rounds setting controls the game length and multipliers', async ({ context }, testInfo) => {
    test.setTimeout(120_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet', 'feet', 'fruit']);

    await openTab(host, 'Setup');
    const rounds = host.getByTestId('max-rounds');
    await expect(rounds).toHaveValue('3');
    await expect(rounds.locator('option')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    await rounds.selectOption('2');
    await expect(host.getByTestId('round-plan').locator('li')).toHaveText([/Round 1\s*×1/, /Round 2\s*×2/]);
    await capture(host, testInfo, 'host-setup-rounds');

    // The queue explains which questions will not be reached.
    await openTab(host, 'Questions');
    await expect(host.getByTestId('queue-rounds-left')).toContainText('2 rounds left to play');
    await expect(host.getByTestId('queue-warning')).toContainText(/last\s*2 queued questions are spares/);
    await expect(host.getByTestId('queue-slot')).toHaveText([/Round 1\s*×1/, /Round 2\s*×2/, /Spare/, /Spare/]);

    await openTab(host, 'Game Control');
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 1 of 2 · points ×1/);
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Refrigerator');
    await award(host);
    await host.getByTestId('load-next').click();
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 2 of 2 · points ×2/);

    // Fewer rounds than have been started is refused, with the reason, and nothing changes.
    await openTab(host, 'Setup');
    await rounds.selectOption('1');
    await expect(host.locator('.host-snackbar')).toContainText(/Round 2 has already started/);
    await expect(rounds).toHaveValue('2');
    await openTab(host, 'Game Control');
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 2 of 2 · points ×2/);

    await faceOff(host);
    await reveal(host, 'Dog');
    await award(host, { confirm: true });
    await expect(boardScore(board, 'A')).toHaveText('175');
    await expect(host.getByTestId('load-next')).toHaveCount(0);
    await expect(host.getByTestId('finish-game')).toBeVisible();

    // Adding rounds before finishing extends the game; multipliers stop at ×3.
    await openTab(host, 'Setup');
    await rounds.selectOption('4');
    await openTab(host, 'Game Control');
    await expect(host.getByTestId('finish-game')).toHaveCount(0);
    await host.getByTestId('load-next').click();
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 3 of 4 · points ×3/);
    await faceOff(host);
    await reveal(host, 'Shoes');
    await award(host);
    await expect(boardScore(board, 'A')).toHaveText('349');
    await host.getByTestId('load-next').click();
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 4 of 4 · points ×3/);
    await expect(board.locator('.round-score-display .label')).toHaveText(/Round 4\s*·\s*Triple points/i);
    await faceOff(host);
    await reveal(host, 'Apple');
    await award(host, { confirm: true });
    await expect(boardScore(board, 'A')).toHaveText('493');
    await host.getByTestId('finish-game').click();
    await expectBoardPhase(board, 'GAME_OVER');

    // Once the game is over the setting is locked until a new game.
    await openTab(host, 'Setup');
    await expect(rounds).toBeDisabled();
    await expect(host.getByTestId('max-rounds-locked')).toContainText(/The game is over/);
    expectNoErrors(game);
  });
});

test.describe('new game, end game and reset', () => {
  test('New Game keeps the teams and queue; New Game with new teams resets them', async ({
    context,
  }, testInfo) => {
    test.setTimeout(120_000);
    const game = await openGame(context);
    const { host, board } = game;
    await openTab(host, 'Setup');
    await host.locator('#teamAName').fill('Lightning');
    await host.locator('#teamBName').fill('Thunder');
    await host.locator('#teamAKey').press('q');
    await host.getByTestId('max-rounds').selectOption('5');
    await host.getByRole('switch', { name: /Large Text Mode/i }).click();
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet', 'feet']);
    await openTab(host, 'Game Control');
    await host.getByTestId('load-next').click();
    await faceOff(host, { buzz: 'q' });
    await reveal(host, 'Refrigerator');
    await award(host);
    await host.getByTestId('load-next').click();
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expect(host.getByTestId('queue-count')).toContainText('1 question in queue');

    // Cancel is the focused, safe default and changes nothing.
    await openTab(host, 'Setup');
    await capture(host, testInfo, 'host-setup-danger-zone');
    await host.getByTestId('new-game').click();
    const cancel = host.getByTestId('danger-zone').getByTestId('confirm-cancel');
    await expect(cancel).toBeFocused();
    await expect(host.getByTestId('new-game-confirm')).toBeVisible();
    await capture(host, testInfo, 'host-setup-danger-zone-armed');
    await cancel.click();
    await expect(host.getByTestId('new-game-confirm')).toHaveCount(0);
    await expect(host.getByTestId('new-game')).toBeFocused();
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expectBoardPhase(board, 'QUESTION_LOADED');
    // A double-click on the arming button must not run the action.
    await host.getByTestId('new-game').dblclick();
    await host.waitForTimeout(200);
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expectBoardPhase(board, 'QUESTION_LOADED');
    await host.keyboard.press('Escape');
    await expect(host.getByTestId('new-game-confirm')).toHaveCount(0);

    // New game, same teams.
    await dangerAction(host, 'new-game');
    await expectBoardPhase(board, 'SETUP');
    await expect(board.getByTestId('board-idle')).toContainText(/Get ready to play/i);
    await expect(boardScore(board, 'A')).toHaveText('0');
    await expect(boardTeamName(board, 'A')).toHaveText('Lightning');
    await expect(boardTeamName(board, 'B')).toHaveText('Thunder');
    await expect(host.locator('#teamAName')).toHaveValue('Lightning');
    await expect(host.locator('#teamAKey')).toHaveValue('q');
    await expect(host.getByTestId('max-rounds')).toHaveValue('5');
    await expect(board.locator('.board-main')).toHaveClass(/large-text/);
    await expect(host.getByTestId('undo')).toBeDisabled();
    // The queue is kept (the abandoned question is not put back) and nothing is marked used.
    await expect(host.getByTestId('queue-count')).toContainText('1 question in queue');
    await openTab(host, 'Questions');
    await expect(host.getByTestId('library-count')).toContainText('1,833');
    await expect(host.getByTestId('marker-used')).toHaveCount(0);
    await openTab(host, 'Game Control');
    await expect(host.getByTestId('round-rules')).toHaveText(/Round 1 of 5 · points ×1/);
    await expectPhase(host, 'SETUP');

    // The new game plays normally with the kept team key.
    await host.getByTestId('load-next').click();
    await faceOff(host, { buzz: 'q' });
    await reveal(host, 'Shoes');
    await award(host);
    await expect(boardScore(board, 'A')).toHaveText('58');

    // New game, new teams.
    await queueSamples(host, ['fruit']);
    await dangerAction(host, 'new-game-fresh');
    await expectBoardPhase(board, 'SETUP');
    await expect(boardScore(board, 'A')).toHaveText('0');
    await expect(boardTeamName(board, 'A')).toHaveText('Team A');
    await expect(boardTeamName(board, 'B')).toHaveText('Team B');
    await expect(host.locator('#teamAName')).toHaveValue('Team A');
    await expect(host.locator('#teamAKey')).toHaveValue('a');
    await expect(host.getByTestId('queue-count')).toContainText('0 questions in queue');
    // Settings and the imported library are not part of a game.
    await expect(host.getByTestId('max-rounds')).toHaveValue('5');
    await expect(board.locator('.board-main')).toHaveClass(/large-text/);
    await openTab(host, 'Questions');
    await expect(host.getByTestId('library-count')).toContainText('1,833');
    expectNoErrors(game);
  });

  test('End game now finishes early with the leader, and a new game can follow', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await openTab(host, 'Setup');
    await expect(host.getByTestId('end-game-now')).toBeDisabled();
    await expect(host.getByTestId('end-game-now-reason')).toHaveText('No game is in progress yet.');

    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet']);
    await openTab(host, 'Game Control');
    await host.getByTestId('load-next').click();
    await faceOff(host, { buzz: 'l' });
    await reveal(host, 'Refrigerator');
    await award(host);
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Dog');

    // Round 2 is live and unscored: it is abandoned, the banked 130 goes to nobody.
    await dangerAction(host, 'end-game-now');
    await expectBoardPhase(board, 'GAME_OVER');
    await expect(board.getByTestId('board-winner')).toContainText(/Winner\s*Team B/i);
    await expect(board.getByTestId('board-winner')).toContainText(/Final score 0 – 45/);
    await expect(host.getByTestId('end-game-now')).toBeDisabled();
    await expect(host.getByTestId('end-game-now-reason')).toHaveText('The game is already over.');
    await capture(board, testInfo, 'board-ended-early');

    await openTab(host, 'Game Control');
    await expect(host.getByTestId('game-over')).toContainText('Winner: Team B');
    await expect(host.locator('app-answer-control-panel')).toContainText('The game is over');
    // Ending early is an undo step: one click returns to the live round.
    await host.getByTestId('undo').click();
    await expectPhase(host, 'PLAYING');
    await expect(board.getByTestId('board-question')).toHaveText(SAMPLE.pet.text);
    await dangerAction(host, 'end-game-now');
    await openTab(host, 'Game Control');
    await host.getByTestId('go-to-setup').click();
    await expect(host.getByRole('tab', { name: /Setup/i })).toHaveAttribute('aria-selected', 'true');

    await dangerAction(host, 'new-game');
    await expectBoardPhase(board, 'SETUP');
    await expect(boardScore(board, 'B')).toHaveText('0');
    await expect(hostScore(host, 'B')).toHaveText('0');
    expectNoErrors(game);
  });

  test('Reset everything clears the saved game, sound settings and imported questions', async ({
    context,
  }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    const stored = () =>
      host.evaluate(() => ({
        keys: Object.keys(localStorage).sort(),
        imported: localStorage.getItem('familyFeud.v1.importedQuestions'),
        audio: localStorage.getItem('familyFeud.v1.audio'),
      }));

    await openTab(host, 'Setup');
    await host.locator('#teamAName').fill('Lightning');
    await host.getByRole('switch', { name: /Sound cues/i }).click();
    await expect(host.getByRole('switch', { name: /Sound cues/i })).not.toBeChecked();
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet']);
    await openTab(host, 'Game Control');
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Refrigerator');
    await award(host);

    const before = await stored();
    expect(before.keys).toEqual(['familyFeud.v1.audio', 'familyFeud.v1.game', 'familyFeud.v1.importedQuestions']);
    expect(JSON.parse(before.imported!)).toHaveLength(5);
    expect(JSON.parse(before.audio!).muted).toBe(true);

    await dangerAction(host, 'reset-everything');
    await expect(host.locator('.host-snackbar')).toContainText(/All saved data was cleared/);
    await expectBoardPhase(board, 'SETUP');
    await expect(boardScore(board, 'A')).toHaveText('0');
    await expect(boardTeamName(board, 'A')).toHaveText('Team A');
    await expect(host.locator('#teamAName')).toHaveValue('Team A');
    await expect(host.getByRole('switch', { name: /Sound cues/i })).toBeChecked();
    await expect(host.getByTestId('queue-count')).toContainText('0 questions in queue');
    await expect(host.getByTestId('undo')).toBeDisabled();
    await openTab(host, 'Questions');
    await expect(host.getByTestId('library-count')).toContainText('1,828');
    await expect(host.getByTestId('import-result')).toHaveCount(0);
    await host.getByTestId('library-search').fill(SAMPLE.kitchen.text);
    await expect(host.getByTestId('library-no-results')).toBeVisible();
    await host.getByTestId('library-search').fill('');

    const after = await stored();
    expect(after.imported).toBeNull();
    expect(after.keys).not.toContain('familyFeud.v1.importedQuestions');

    // A reload starts from the clean state, not the old game.
    await host.reload();
    await expect(host.getByTestId('host-active')).toBeVisible();
    await expectPhase(host, 'SETUP');
    await expect(hostScore(host, 'A')).toHaveText('0');
    await expect(host.getByTestId('host-score-A')).toContainText('Team A');
    await openTab(host, 'Questions');
    await expect(host.getByTestId('library-count')).toContainText('1,828');
    await expect(boardScore(board, 'A')).toHaveText('0');
    expectNoErrors(game);
  });
});
