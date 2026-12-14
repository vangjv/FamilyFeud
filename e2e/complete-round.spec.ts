import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import {
  BOARD_1080,
  BOARD_4K,
  GOLD,
  HOST_DESKTOP,
  HOST_LAPTOP,
  SAMPLE,
  addStrikes,
  award,
  boardBank,
  boardScore,
  boardStrikes,
  boardTeamName,
  boardTile,
  capture,
  expectBoardFits,
  expectBoardPhase,
  expectInViewport,
  expectNoErrors,
  expectPhase,
  expectStrikes,
  faceOff,
  hostScore,
  importSample,
  loadFromLibrary,
  openGame,
  openTab,
  pageScrolls,
  queueSamples,
  reveal,
  revealButton,
  startSampleRound,
  waitForBoardConnected,
  watchPage,
} from './support/game';

const KITCHEN = SAMPLE.kitchen.text;

test.describe('synchronized game quality gate', () => {
  test('bundled questions are playable without a file and a custom template remains available', async ({
    context,
  }, testInfo) => {
    const game = await openGame(context);
    const { host, board } = game;

    await openTab(host, 'Questions');
    await expect(host.getByTestId('library-count')).toContainText('1,828');
    await expect(host.getByTestId('queue-empty')).toBeVisible();

    const downloadPromise = host.waitForEvent('download');
    await host.getByTestId('download-template').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('questions.json');
    const downloadPath = await download.path();
    expect(downloadPath).not.toBeNull();
    const template = JSON.parse(await readFile(downloadPath!, 'utf8')) as Record<
      string,
      [string, number][]
    >;
    expect(Object.keys(template).length).toBeGreaterThan(0);
    expect(Object.values(template)[0][0].length).toBe(2);

    // A bundled question loads with no import at all — hidden until the host shows it.
    const firstBundled = (await host.locator('.question-list .question-text').first().innerText()).trim();
    await host.locator('.question-list .load-button').first().click();
    await expectBoardPhase(board, 'QUESTION_LOADED');
    await expect(board.getByTestId('board-question')).toHaveCount(0);
    await expect(board.getByTestId('board-status-strip')).toContainText(/Question coming up/i);
    await capture(host, testInfo, 'host-bundled-question-library');
    await openTab(host, 'Game Control');
    await host.getByTestId('show-question').click();
    await expect(board.getByTestId('board-question')).toHaveText(firstBundled);
    await capture(board, testInfo, 'board-bundled-question-loaded');

    await openTab(host, 'Questions');
    await host.setViewportSize(HOST_LAPTOP);
    await expect(host.getByTestId('download-template')).toBeInViewport();
    await capture(host, testInfo, 'host-bundled-question-library-1280x720');

    await board.setViewportSize(BOARD_4K);
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-bundled-question-loaded-4k');

    // Imports are additive and listed first.
    await importSample(host);
    await expect(host.getByTestId('library-count')).toContainText('1,833');
    await expect(host.locator('.question-list .question-text').first()).toHaveText(KITCHEN);

    expectNoErrors(game);
  });

  test('board popup can recover after closure and host warns before active-game navigation', async ({
    context,
  }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    const dialogs: string[] = [];
    const host = await context.newPage();
    watchPage(host, 'host', errors, dialogs);
    await host.setViewportSize(HOST_DESKTOP);
    await host.goto('/host');
    await expect(host.getByRole('heading', { name: 'Host Console' })).toBeVisible();

    const initialBoardPromise = host.waitForEvent('popup');
    await host.getByTestId('open-board').click();
    const board = await initialBoardPromise;
    watchPage(board, 'board', errors, dialogs);
    await board.setViewportSize(BOARD_1080);
    await waitForBoardConnected(board);

    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('show-question').click();
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);

    await board.close();
    const reopenedBoardPromise = host.waitForEvent('popup');
    await host.getByTestId('open-board').click();
    const reopenedBoard = await reopenedBoardPromise;
    watchPage(reopenedBoard, 'reopened board', errors, dialogs);
    await reopenedBoard.setViewportSize(BOARD_1080);
    await waitForBoardConnected(reopenedBoard);
    await expect(reopenedBoard.getByTestId('board-question')).toHaveText(KITCHEN);

    // The only dialog the app may ever raise is the browser's own leave warning.
    expect(dialogs).toEqual([]);
    const warning = host.waitForEvent('dialog');
    await host.close({ runBeforeUnload: true });
    expect((await warning).type()).toBe('beforeunload');
    expect(dialogs).toEqual(['beforeunload']);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('host is keyboard operable and board accessibility modes remain usable', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await startSampleRound(game);
    await reveal(host, 'Refrigerator');

    const fontSize = (selector: string) =>
      board.locator(selector).first().evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    const hostFont = () =>
      host.evaluate(() => ({
        body: getComputedStyle(document.body).fontSize,
        answer: getComputedStyle(document.querySelector('.answer-text')!).fontSize,
        background: getComputedStyle(document.body).backgroundColor,
        classes: document.documentElement.className + ' ' + document.body.className,
      }));
    const normal = {
      question: await fontSize('[data-testid="board-question"] h1'),
      answer: await fontSize('.answer-text-inner'),
      team: await fontSize('.team-name-text'),
      strip: await fontSize('.strip-line'),
    };
    const hostBefore = await hostFont();

    await openTab(host, 'Setup');
    await host.getByRole('switch', { name: /High Contrast Mode/i }).click();
    await expect(board.locator('.board-main.high-contrast')).toBeVisible();
    await expect(board.locator('.board-main')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    await expect(board.locator('.board-header h1')).toHaveCSS('color', 'rgb(255, 230, 0)');
    await capture(board, testInfo, 'board-high-contrast-1920x1080');

    await host.getByRole('switch', { name: /Large Text Mode/i }).click();
    await expect(board.locator('.board-main.large-text')).toBeVisible();
    // Large text must actually enlarge normal-length content, not just set a class.
    await expect.poll(() => fontSize('[data-testid="board-question"] h1')).toBeGreaterThan(normal.question * 1.1);
    await expect.poll(() => fontSize('.answer-text-inner')).toBeGreaterThan(normal.answer * 1.1);
    await expect.poll(() => fontSize('.team-name-text')).toBeGreaterThan(normal.team * 1.1);
    await expect.poll(() => fontSize('.strip-line')).toBeGreaterThan(normal.strip * 1.1);
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-high-contrast-large-text-1920x1080');
    await board.setViewportSize(BOARD_4K);
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-high-contrast-large-text-3840x2160');
    await board.setViewportSize(BOARD_1080);

    // They are board settings: the host console keeps its own readable theme.
    await openTab(host, 'Game Control');
    const hostAfter = await hostFont();
    expect(hostAfter).toEqual(hostBefore);
    expect(hostAfter.classes).not.toMatch(/high-contrast|large-text/);
    await capture(host, testInfo, 'host-with-board-modes-on-1440x900');

    await host.getByRole('tab', { name: /Game Control/i }).focus();
    await host.keyboard.press('Tab');
    const focus = await host.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return { control: false, visible: false };
      const style = getComputedStyle(active);
      return {
        control: active.matches('button, input, a, select, [role="tab"], [role="switch"]'),
        visible: style.outlineStyle !== 'none' || style.boxShadow !== 'none',
      };
    });
    expect(focus).toEqual({ control: true, visible: true });

    // A focused button is operated from the keyboard alone.
    await revealButton(host, 'Stove').focus();
    await host.keyboard.press('Enter');
    await expect(boardTile(board, 1)).toContainText(/stove/i);

    await openTab(host, 'Setup');
    await expect(host.getByTestId('open-board')).toBeVisible();
    await expect(host.getByRole('switch', { name: /Show Connection Status/i })).toBeVisible();
    await host.getByRole('switch', { name: /Large Text Mode/i }).click();
    await host.getByRole('switch', { name: /High Contrast Mode/i }).click();
    await expect(board.locator('.board-main.high-contrast, .board-main.large-text')).toHaveCount(0);
    await expect.poll(() => fontSize('.answer-text-inner')).toBe(normal.answer);
    expectNoErrors(game);
  });

  test('soundboard plays supplied tracks and game actions trigger the matching cues', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    await context.addInitScript(() => {
      const audioEvents: Array<{ type: 'play' | 'pause'; path: string }> = [];
      Object.defineProperty(window, '__audioEvents', {
        configurable: true,
        value: audioEvents,
      });
      HTMLMediaElement.prototype.play = function () {
        audioEvents.push({ type: 'play', path: new URL(this.src).pathname });
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = function () {
        audioEvents.push({ type: 'pause', path: new URL(this.src).pathname });
      };
    });
    type AudioWindow = Window & { __audioEvents: Array<{ type: 'play' | 'pause'; path: string }> };

    const game = await openGame(context);
    const { host } = game;

    const soundPaths = [
      '/sounds/theme.mp3',
      '/sounds/good-answer.mp3',
      '/sounds/strike.mp3',
      '/sounds/try-again.mp3',
      '/sounds/applause.mp3',
      '/sounds/fast-money-answer-reveal.mp3',
    ];
    const soundResponses = await host.evaluate(async (paths) => {
      return Promise.all(
        paths.map(async (soundPath) => {
          const response = await fetch(soundPath);
          return {
            path: soundPath,
            ok: response.ok,
            contentType: response.headers.get('content-type'),
          };
        }),
      );
    }, soundPaths);
    expect(soundResponses).toEqual(
      soundPaths.map((soundPath) => ({ path: soundPath, ok: true, contentType: 'audio/mpeg' })),
    );

    const soundboard = host.getByTestId('soundboard');
    await expect(soundboard).toBeInViewport({ ratio: 1 });

    for (const label of ['Theme', 'Good Answer', 'Strike', 'Try Again', 'Applause', 'Fast Money Reveal']) {
      await soundboard.getByRole('button', { name: `Play ${label}`, exact: true }).click();
      await expect(soundboard.getByRole('button', { name: `Pause ${label}`, exact: true })).toBeVisible();
      await soundboard.getByRole('button', { name: `Pause ${label}`, exact: true }).click();
    }

    await soundboard.getByRole('button', { name: 'Play Theme', exact: true }).click();
    await capture(host, testInfo, 'host-soundboard-theme-playing-1440x900');
    await soundboard.getByRole('button', { name: /Stop soundboard playback/i }).click();
    await expect(soundboard.getByRole('button', { name: 'Play Theme', exact: true })).toBeVisible();

    // Mute and volume are one setting shared with the Setup tab.
    await soundboard.getByRole('button', { name: /Mute sound cues/i }).click();
    await expect(soundboard.getByRole('button', { name: /Unmute sound cues/i })).toBeVisible();
    const volume = soundboard.getByLabel('Volume', { exact: true });
    await volume.fill('0.2');
    await expect(volume).toHaveValue('0.2');
    await openTab(host, 'Setup');
    await expect(host.getByRole('switch', { name: /Sound cues/i })).not.toBeChecked();
    await expect(host.getByTestId('sound-volume-value')).toHaveText('20%');
    await host.getByRole('switch', { name: /Sound cues/i }).click();
    await openTab(host, 'Game Control');
    await expect(soundboard.getByRole('button', { name: /Mute sound cues/i })).toBeVisible();
    await capture(host, testInfo, 'host-soundboard-1440x900');

    await host.setViewportSize(HOST_LAPTOP);
    await expect(soundboard.getByRole('button', { name: 'Play Fast Money Reveal', exact: true })).toBeInViewport({
      ratio: 1,
    });
    await capture(host, testInfo, 'host-soundboard-1280x720');
    await host.setViewportSize(HOST_DESKTOP);
    await host.evaluate(() => {
      (window as unknown as AudioWindow).__audioEvents.length = 0;
    });

    await startSampleRound(game);
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 3);
    await host.getByTestId('steal-missed').click();
    await expectPhase(host, 'ROUND_ENDED');
    await queueSamples(host, ['pet']);
    await openTab(host, 'Game Control');
    await host.getByTestId('load-next').click();
    await faceOff(host);
    await reveal(host, 'Dog');
    await award(host);

    const audioEvents = await host.evaluate(() => (window as unknown as AudioWindow).__audioEvents);
    expect(audioEvents).toContainEqual({ type: 'play', path: '/sounds/good-answer.mp3' });
    expect(audioEvents).toContainEqual({ type: 'play', path: '/sounds/strike.mp3' });
    expect(audioEvents).toContainEqual({ type: 'play', path: '/sounds/try-again.mp3' });
    expect(audioEvents).toContainEqual({ type: 'play', path: '/sounds/applause.mp3' });
    expectNoErrors(game);
  });

  test('visual and motion milestone states use the approved palette and finite feedback', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    const running = (selector: string) =>
      board
        .locator(selector)
        .first()
        .evaluate((element) =>
          element.getAnimations().some((animation) => animation.playState === 'running'),
        );

    // Title card before any round: deep navy stage, gold title, no leftover "waiting" text.
    await expect(board.locator('.board-main')).toHaveAttribute('data-mode', 'idle');
    await expect(board.getByTestId('board-idle')).toContainText(/Get ready to play/i);
    await expect(board.locator('.board-header h1')).toHaveCSS('color', GOLD);
    await capture(board, testInfo, 'board-idle-title-card');

    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('show-question').click();
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await expect(board.locator('.board-header h1')).toHaveCSS('color', GOLD);
    await expect(boardTile(board, 0).locator('.front')).toHaveCSS('border-top-color', GOLD);
    await expect(board.locator('.question-container')).toHaveCSS('border-top-color', GOLD);
    // Unused strike slots are empty outlines, not lit crosses.
    await expect(board.locator('.strike-symbol')).toHaveCount(3);
    await expect(boardStrikes(board)).toHaveCount(0);
    await expect(board.locator('.strike-symbol svg')).toHaveCount(0);

    await host.getByTestId('open-buzzers').click();
    await expect(board.getByTestId('board-status-strip')).toContainText(/Face-off\s*Buzzers open/i);
    await expect(board.locator('.strip-lamp')).toHaveCount(2);
    await expect(board.locator('.buzzer-icon-wrapper.pulsing')).toHaveCount(2);
    await capture(board, testInfo, 'board-visual-face-off-armed');

    await host.keyboard.press('a');
    await expect(board.locator('.buzzer-icon-wrapper.buzzed')).toHaveCount(1);
    await expect.poll(() => running('.buzzer-icon-wrapper.buzzed')).toBeTruthy();
    await host.getByTestId('decision-play').click();
    await expect(board.getByTestId('board-status-strip')).toContainText(/Playing:\s*Team A/i);
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);

    await revealButton(host, 'Refrigerator').click();
    await expect.poll(() => running('.flipper')).toBeTruthy();
    await expect.poll(() => running('.flipper')).toBeFalsy();

    await host.getByTestId('add-strike').click();
    await expect(board.getByTestId('strike-flash')).toBeVisible();
    await expect.poll(() => running('.strike-symbol.active')).toBeTruthy();
    // Feedback is finite: the flash removes itself and nothing keeps running on the slot.
    await expect(board.getByTestId('strike-flash')).toHaveCount(0, { timeout: 4_000 });
    await expect.poll(() => running('.strike-symbol.active')).toBeFalsy();
    await addStrikes(host, 2);
    await expect(board.getByTestId('board-status-strip')).toContainText(/Chance to steal:\s*Team B/i);
    await expect(boardStrikes(board)).toHaveCount(3);
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    await expect(board.locator('.decision-content.steal')).toHaveCSS('border-top-color', GOLD);
    await capture(board, testInfo, 'board-visual-motion-steal');

    await host.getByTestId('steal-missed').click();
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expect(board.getByTestId('board-round-result')).toContainText(/No steal\s*45 points to\s*Team A/i);
    await capture(board, testInfo, 'board-visual-motion-award');
    expectNoErrors(game);
  });

  test('host live console fits one screen and primary controls stay reachable at required desktop viewports', async ({
    context,
  }, testInfo) => {
    test.setTimeout(120_000);
    const game = await openGame(context);
    const { host } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet']);
    await openTab(host, 'Game Control');
    await expect(host.getByRole('heading', { name: 'Host Console' })).toBeVisible();

    /** At 1440x900 the whole round loop needs no scrolling at all. */
    const expectOneScreen = async (step: string, controls: string[]) => {
      expect(await pageScrolls(host), `page scroll at ${step}`).toEqual({ x: false, y: false });
      await expectInViewport(host, [
        host.getByTestId('next-step'),
        host.getByTestId('undo'),
        host.getByTestId('host-score-A'),
        host.getByTestId('host-score-B'),
        host.getByTestId('strike-count'),
        host.getByTestId('corrections-toggle'),
        host.getByTestId('soundboard'),
        ...controls.map((id) => host.getByTestId(id).first()),
      ]);
      const innerScroll = await host.evaluate(() =>
        ['.live', '.workspace', 'app-answer-control-panel .answer-list', '.control-column'].map((selector) => {
          const element = document.querySelector<HTMLElement>(selector);
          return element ? element.scrollHeight > element.clientHeight + 1 : false;
        }),
      );
      expect(innerScroll, `inner scroll at ${step}`).toEqual([false, false, false, false]);
      await capture(host, testInfo, `host-1440x900-${step}`);
    };

    await expectOneScreen('ready', ['load-next']);
    await host.getByTestId('load-next').click();
    await expectOneScreen('question-loaded', ['show-question', 'open-buzzers', 'give-control-A', 'give-control-B']);
    await host.getByTestId('show-question').click();
    await host.getByTestId('open-buzzers').click();
    await expectOneScreen('face-off', ['buzzers-open', 'face-off-miss', 'reset-buzzers']);
    await host.keyboard.press('a');
    await expectOneScreen('decision', ['decision-play', 'decision-pass', 'reveal-answer']);
    await host.getByTestId('decision-play').click();
    await reveal(host, 'Refrigerator');
    await expectOneScreen('playing', [
      'award-points',
      'add-strike',
      'remove-strike',
      'switch-playing-team',
      'discard-question',
      'score-input-A',
      'score-update-B',
      'round-bank',
      'shortcut-legend',
    ]);
    await expect(host.getByTestId('answer-row')).toHaveCount(4);
    for (const row of await host.getByTestId('answer-row').all()) {
      await expect(row).toBeInViewport({ ratio: 1 });
    }
    await addStrikes(host, 3);
    await expectOneScreen('steal', ['steal-missed', 'steal-success', 'steal-with-answer']);
    await host.getByTestId('steal-missed').click();
    await expectOneScreen('round-over', ['round-result', 'reveal-all', 'load-next', 'clear-round']);

    // 1280x720: the primary action for every phase is on screen without scrolling.
    await host.setViewportSize(HOST_LAPTOP);
    const expectPrimary = async (step: string, controls: string[]) => {
      await expectInViewport(host, [
        host.getByTestId('next-step'),
        host.getByTestId('undo'),
        ...controls.map((id) => host.getByTestId(id).first()),
      ]);
      const actions = await host.getByTestId('next-step-action').locator('button').all();
      expect(actions.length, `primary actions at ${step}`).toBeGreaterThan(0);
      for (const action of actions) {
        await expect(action).toBeInViewport({ ratio: 1 });
      }
      expect((await pageScrolls(host)).x, `horizontal scroll at ${step}`).toBeFalsy();
      await capture(host, testInfo, `host-1280x720-${step}`);
    };
    await expectPrimary('round-over', ['reveal-all', 'load-next']);
    await host.getByTestId('load-next').click();
    await expectPrimary('question-loaded', ['show-question', 'open-buzzers']);
    await host.getByTestId('show-question').click();
    await host.getByTestId('open-buzzers').click();
    await host.keyboard.press('l');
    await expectPrimary('decision', ['decision-play', 'decision-pass']);
    await host.getByTestId('decision-pass').click();
    await reveal(host, 'Dog');
    await expectPrimary('playing', ['award-points', 'add-strike', 'reveal-answer']);
    for (const row of await host.getByTestId('answer-row').all()) {
      await expect(row).toBeInViewport({ ratio: 1 });
    }
    await addStrikes(host, 3);
    await expectPrimary('steal', ['steal-missed', 'steal-with-answer']);

    // Keyboard focus is visible on the live console.
    await host.getByTestId('steal-missed').focus();
    await host.keyboard.press('Tab');
    const focusVisible = await host.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      if (!active || active === document.body) return false;
      const style = getComputedStyle(active);
      return style.outlineStyle !== 'none' || style.boxShadow !== 'none';
    });
    expect(focusVisible).toBeTruthy();
    expectNoErrors(game);
  });

  test('projector board fits all gameplay regions at 1080p and 4K', async ({ context }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await startSampleRound(game);
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 1);
    await expect(board.getByTestId('strike-flash')).toHaveCount(0, { timeout: 4_000 });

    for (const viewport of [BOARD_1080, BOARD_4K]) {
      await board.setViewportSize(viewport);
      await expectBoardFits(board);
      // Question, all eight slots, both scores, round total and strikes are on screen.
      await expectInViewport(board, [
        board.getByTestId('board-question'),
        board.getByTestId('board-status-strip'),
        boardScore(board, 'A'),
        boardScore(board, 'B'),
        boardBank(board),
        board.locator('app-strike-indicator'),
      ]);
      await expect(board.locator('.answer-slot-container')).toHaveCount(8);
      for (const tile of await board.locator('.answer-slot-container').all()) {
        await expect(tile).toBeInViewport({ ratio: 1 });
      }
      // The stage is a true 16:9 scale of the 1080p layout.
      const stage = await board.locator('.stage').boundingBox();
      expect(Math.round(stage!.width)).toBe(viewport.width);
      expect(Math.round(stage!.height)).toBe(viewport.height);
      await capture(board, testInfo, `board-projector-${viewport.width}x${viewport.height}`);
    }
    expectNoErrors(game);
  });

  test('board refresh restores state and clearly reports host loss', async ({ context }, testInfo) => {
    test.setTimeout(60_000);
    const game = await openGame(context);
    const { host, board } = game;

    // The connection pill is an operator aid and is off unless the host turns it on.
    await expect(board.locator('app-connection-status')).toHaveCount(0);
    await openTab(host, 'Setup');
    await host.getByRole('switch', { name: /Show Connection Status/i }).click();
    await expect(board.locator('app-connection-status')).toContainText('Connected');

    await startSampleRound(game);
    await reveal(host, 'Refrigerator');
    await addStrikes(host, 1);

    await board.reload({ waitUntil: 'domcontentloaded' });
    await waitForBoardConnected(board);
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    await expect(boardStrikes(board)).toHaveCount(1);
    await expect(boardBank(board)).toHaveText('45');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Playing:\s*Team A/i);
    // A refresh replays no strike flash.
    await expect(board.getByTestId('strike-flash')).toHaveCount(0);

    await host.close();
    await expect(board.locator('.board-main')).toHaveAttribute('data-connection', 'disconnected', {
      timeout: 16_000,
    });
    await expect(board.getByText('Host window required', { exact: true })).toBeVisible();
    // The last state stays up; losing the host never blanks the board.
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    await capture(board, testInfo, 'board-host-loss-reported');
    expectNoErrors(game);
  });

  test('three rounds apply clear multipliers and end with a synchronized winner', async ({
    context,
  }, testInfo) => {
    test.setTimeout(120_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet', 'feet', 'fruit']);
    await openTab(host, 'Game Control');

    const rounds = [
      { top: 'Refrigerator', points: 45, bonus: /^\s*Round 1\s*$/i },
      { top: 'Dog', points: 65, bonus: /Round 2\s*·\s*Double points/i },
      { top: 'Shoes', points: 58, bonus: /Round 3\s*·\s*Triple points/i },
    ];
    let total = 0;
    for (let round = 1; round <= 3; round += 1) {
      const { top, points, bonus } = rounds[round - 1];
      await host.getByTestId('load-next').click();
      await expect(host.getByTestId('round-rules')).toHaveText(
        new RegExp(`Round ${round} of 3 · points ×${round}`),
      );
      await expect(board.locator('.round-score-display .label')).toHaveText(bonus);
      if (round === 2) {
        await capture(board, testInfo, 'board-next-round');
      }
      await faceOff(host);
      await reveal(host, top);
      const bank = host.getByTestId('round-bank');
      await expect(bank).toContainText(String(points));
      if (round > 1) {
        await expect(bank).toContainText(`× ${round} = ${points * round}`);
      }
      if (round === 2) {
        await bank.screenshot({ path: testInfo.outputPath('host-round-2-multiplier.png') });
      }
      await expect(host.getByTestId('award-points')).toContainText(`Award ${points * round} to Team A`);
      // The final round asks before ending with answers still hidden.
      await award(host, { confirm: round === 3 });
      total += points * round;
      await expect(hostScore(host, 'A')).toHaveText(String(total));
      await expect(boardScore(board, 'A')).toHaveText(String(total));
      await expect(board.getByTestId('board-round-result')).toContainText(
        new RegExp(`${points * round} points to\\s*Team A`, 'i'),
      );
      if (round < 3) {
        await expect(host.getByTestId('finish-game')).toHaveCount(0);
      }
    }
    expect(total).toBe(349);

    // After the last round a question can no longer be loaded; the host finishes the game.
    await expect(host.getByTestId('load-next')).toHaveCount(0);
    await expect(host.getByTestId('round-over')).toContainText(/final round/i);
    await host.getByTestId('finish-game').click();
    await expectPhase(host, 'GAME_OVER');
    await expectBoardPhase(board, 'GAME_OVER');
    await expect(board.locator('.board-main')).toHaveAttribute('data-mode', 'over');
    await expect(board.getByTestId('board-winner')).toContainText(/Winner\s*Team A/i);
    await expect(board.getByTestId('board-winner')).toContainText(/Final score 349 – 0/i);
    await expect(host.getByTestId('game-over')).toContainText(/Winner: Team A/);
    await expect(host.getByTestId('game-over')).toContainText(/Final score: Team A 349 – 0 Team B/);
    expect(await pageScrolls(host)).toEqual({ x: false, y: false });
    await capture(host, testInfo, 'host-game-completion');

    await openTab(host, 'Questions');
    const queue = host.locator('app-question-queue');
    await expect(queue.getByTestId('queue-summary')).toContainText(/1\s*question in queue/i);
    await expect(queue.getByTestId('queue-load-next')).toBeDisabled();
    await expect(queue.getByTestId('queue-game-over-note')).toBeVisible();
    await expect(host.getByTestId('load-now').first()).toBeDisabled();
    await capture(host, testInfo, 'host-game-over-queue-disabled');
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-game-winner');
    await board.setViewportSize(BOARD_4K);
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-game-winner-3840x2160');
    expectNoErrors(game);
  });

  test('awards a round once to the playing team and synchronizes manual score corrections', async ({
    context,
  }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);

    const addStrike = host.getByTestId('add-strike');
    await expect(host.getByTestId('award-points')).toHaveCount(0);
    await expect(addStrike).toBeDisabled();
    await host.getByTestId('open-buzzers').click();
    await expect(addStrike).toBeDisabled();
    await host.keyboard.press('a');
    await expect(addStrike).toBeDisabled();
    await expect(host.getByTestId('award-points')).toHaveCount(0);
    await host.getByTestId('decision-play').click();
    await expect(addStrike).toBeEnabled();
    await reveal(host, 'Refrigerator');

    // One award button, for the playing team only.
    const awardButton = host.getByTestId('award-points');
    await expect(awardButton).toHaveCount(1);
    await expect(awardButton).toContainText('Award 45 to Team A');
    await awardButton.dblclick();
    await expectPhase(host, 'ROUND_ENDED');
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expect(boardScore(board, 'B')).toHaveText('0');
    await expect(host.getByTestId('award-points')).toHaveCount(0);
    await expect(host.getByTestId('round-result')).toHaveText('Points to Team A: 45');

    await host.getByTestId('score-input-B').fill('12');
    await host.getByTestId('score-update-B').click();
    await expect(boardScore(board, 'B')).toHaveText('12');
    await host.getByTestId('score-adjust-A-5').click();
    await host.getByTestId('score-adjust-A--10').click();
    await expect(boardScore(board, 'A')).toHaveText('40');
    await expect(hostScore(host, 'A')).toHaveText('40');
    await expect(host.getByTestId('score-input-A')).toHaveValue('40');
    expectNoErrors(game);
  });

  test('third strike offers an explicit steal and awards only the resolved team', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await startSampleRound(game);
    await reveal(host, 'Refrigerator');

    await addStrikes(host, 3);
    await expect(host.getByTestId('add-strike')).toBeDisabled();
    await expectPhase(host, 'STEAL');
    await expectBoardPhase(board, 'STEAL');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Chance to steal:\s*Team B/i);
    await expect(host.getByTestId('next-step-text')).toContainText(/Stealing: Team B.*one answer for\s*45 points/s);
    await expect(host.getByTestId('steal-missed')).toContainText('Steal missed — Team A: 45');
    await expect(host.getByTestId('steal-success')).toContainText('Steal succeeded — Team B: 45');
    await expect(host.getByTestId('steal-with-answer')).toHaveCount(3);
    await expect(host.getByTestId('host-score-B')).toContainText(/Stealing/i);
    await capture(board, testInfo, 'board-steal-opportunity');
    await capture(host, testInfo, 'host-steal-scoring');

    await host.getByTestId('steal-success').click();
    await expectPhase(host, 'ROUND_ENDED');
    await expect(boardScore(board, 'B')).toHaveText('45');
    await expect(boardScore(board, 'A')).toHaveText('0');
    // The round stays on the board with its result; nothing is wiped.
    await expect(board.getByTestId('board-round-result')).toContainText(/Steal!\s*45 points to\s*Team B/i);
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    await expect(boardStrikes(board)).toHaveCount(3);
    await capture(board, testInfo, 'board-steal-awarded-round-over');
    expectNoErrors(game);
  });

  test('round reveals answers once in descending score order and totals them on both screens', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);

    // The answer sheet lists answers highest first, whatever the file order.
    await expect(host.getByTestId('answer-row').locator('.answer-text')).toHaveText([
      'Refrigerator',
      'Stove',
      'Sink',
      'Microwave',
    ]);
    const first = revealButton(host, 'Refrigerator');
    await expect(first).toBeDisabled();
    await host.getByTestId('open-buzzers').click();
    await expect(first).toBeDisabled();
    await host.keyboard.press('a');
    await expect(first).toBeEnabled();
    await host.getByTestId('reset-buzzers').click();
    await expect(first).toBeDisabled();
    await host.keyboard.press('a');
    await expect(first).toBeEnabled();
    for (const viewport of [HOST_DESKTOP, HOST_LAPTOP]) {
      await host.setViewportSize(viewport);
      await expectInViewport(host, [first, host.getByTestId('decision-play'), host.getByTestId('decision-pass')]);
      await capture(host, testInfo, `host-face-off-reveal-enabled-${viewport.width}x${viewport.height}`);
    }
    await host.setViewportSize(HOST_DESKTOP);

    // A face-off answer can go up before Play/Pass, and only once.
    await first.click();
    await expect(host.getByRole('button', { name: 'Revealed Refrigerator', exact: true })).toBeDisabled();
    await expect(host.getByTestId('decision-play')).toBeEnabled();
    await expect(host.getByTestId('decision-pass')).toBeEnabled();
    await expect(host.getByTestId('round-bank')).toContainText('45');
    await expect(boardTile(board, 0)).toContainText(/refrigerator/i);
    await expect(boardTile(board, 0).locator('.answer-points')).toHaveText('45');
    for (const viewport of [BOARD_1080, BOARD_4K]) {
      await board.setViewportSize(viewport);
      await expectBoardFits(board);
      await capture(
        board,
        testInfo,
        `board-face-off-answer-revealed-before-decision-${viewport.width}x${viewport.height}`,
      );
    }
    await board.setViewportSize(BOARD_1080);

    await host.getByTestId('decision-play').click();
    await expect(host.getByRole('button', { name: 'Revealed Refrigerator', exact: true })).toBeDisabled();
    await reveal(host, 'Stove');
    await expect(host.getByTestId('round-bank')).toContainText('77');
    await expect(boardBank(board)).toHaveText('77');
    await expect(boardTile(board, 1)).toContainText(/stove/i);
    await expect(board.getByText('Sink', { exact: true })).toHaveCount(0);
    expectNoErrors(game);
  });

  test('play and pass decisions identify the playing team on host and board', async ({ context }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet']);
    await openTab(host, 'Game Control');

    await host.getByTestId('load-next').click();
    await faceOff(host, { buzz: 'l', decision: 'pass' });
    await expect(host.getByTestId('next-step-text')).toContainText('Playing: Team A.');
    await expect(host.getByTestId('host-score-A')).toContainText(/Playing/i);
    await expect(host.getByTestId('host-score-B')).not.toContainText(/Playing/i);
    await expect(host.locator('app-buzzer-control-panel')).toContainText(/Face-off: Team B · chose to pass/);
    await expect(board.getByTestId('board-status-strip')).toContainText(/Passed · now playing:\s*Team A/i);
    await expect(board.locator('.side-panel.left .team-tag')).toHaveText(/Playing/i);
    await expect(board.locator('.side-panel.right .team-tag')).toHaveCount(0);
    // The question stays on the board for the whole round.
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await reveal(host, 'Refrigerator');
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await award(host);

    await host.getByTestId('load-next').click();
    await faceOff(host, { buzz: 'l', decision: 'play' });
    await expect(host.getByTestId('next-step-text')).toContainText('Playing: Team B.');
    await expect(host.locator('app-buzzer-control-panel')).toContainText(/Face-off: Team B · chose to play/);
    await expect(board.getByTestId('board-status-strip')).toContainText(/^\s*Playing:\s*Team B/i);
    await expect(board.locator('.side-panel.right .team-tag')).toHaveText(/Playing/i);
    await expect(board.getByTestId('board-question')).toHaveText(SAMPLE.pet.text);
    expectNoErrors(game);
  });

  test('face-off accepts only the first configured buzzer and reset re-arms both teams', async ({
    context,
  }) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    await expect(host.getByTestId('next-step-text')).toContainText(/Waiting for the first buzz/);
    // Opening the buzzers also puts the question up.
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);

    // Keys that are not buzzer keys do nothing.
    await host.keyboard.press('k');
    await expectPhase(host, 'FACE_OFF');

    await host.keyboard.press('l');
    await expect(host.getByTestId('next-step-text')).toContainText('Buzzed first: Team B.');
    await host.keyboard.press('a');
    await expect(host.getByTestId('next-step-text')).toContainText('Buzzed first: Team B.');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Team B/i);
    await expect(board.locator('.side-panel.right .buzzed-emoji')).toBeVisible();
    await expect(board.locator('.side-panel.left .buzzed-emoji')).toHaveCount(0);

    await host.getByTestId('reset-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    await expect(board.locator('.buzzer-icon-wrapper.pulsing')).toHaveCount(2);
    await host.keyboard.press('a');
    await expect(host.getByTestId('next-step-text')).toContainText('Buzzed first: Team A.');
    await expect(board.locator('.side-panel.left .buzzed-emoji')).toBeVisible();
    await expect(board.locator('.side-panel.right .buzzed-emoji')).toHaveCount(0);
    expectNoErrors(game);
  });

  test('queued question loads without exposing hidden answers on the board', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;
    await importSample(host);
    await queueSamples(host, ['kitchen', 'pet']);

    const queue = host.locator('app-question-queue');
    await expect(queue.getByTestId('queue-summary')).toContainText(/2\s*questions in queue/i);
    const nextQuestion = queue.getByTestId('queue-load-next');
    await expect(nextQuestion).toBeEnabled();
    await nextQuestion.click();
    await expect(queue.getByTestId('queue-summary')).toContainText(/1\s*question in queue/i);
    await expect(nextQuestion).toBeDisabled();
    await expect(queue.getByTestId('queue-on-board')).toContainText(KITCHEN);

    // Loaded hidden: the board shows eight slots, a count, and no question or answer text.
    await expectBoardPhase(board, 'QUESTION_LOADED');
    await expect(board.locator('.answer-slot-container')).toHaveCount(8);
    await expect(board.locator('.question-hidden')).toContainText(/4 answers on the board/i);
    await expect(board.getByTestId('board-question')).toHaveCount(0);
    const hiddenHtml = (await board.locator('body').innerHTML()).toLowerCase();
    for (const [answer] of SAMPLE.kitchen.answers) {
      expect(hiddenHtml, `"${answer}" must not be in the board DOM`).not.toContain(answer.toLowerCase());
    }
    expect(hiddenHtml).not.toContain('kitchen');
    await expect(board.locator('.answer-points')).toHaveCount(0);
    await capture(host, testInfo, 'host-active-queue-disabled');
    await capture(board, testInfo, 'board-queued-question-hidden-answers');

    await openTab(host, 'Game Control');
    const visibility = host.getByTestId('question-visibility');
    await expect(visibility).toHaveAttribute('aria-pressed', 'false');
    await visibility.click();
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await visibility.click();
    await expect(board.getByTestId('board-question')).toHaveCount(0);
    await expect(board.locator('.question-hidden')).toContainText(/4 answers on the board/i);
    expectNoErrors(game);
  });

  test('setup keeps team and buzzer configuration synchronized with the board', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    const dialogs: string[] = [];
    const host = await context.newPage();
    watchPage(host, 'host', errors, dialogs);
    await host.setViewportSize(HOST_DESKTOP);
    await host.goto('/host');
    await openTab(host, 'Setup');

    const boardPromise = host.waitForEvent('popup');
    await host.getByTestId('open-board').click();
    const board = await boardPromise;
    watchPage(board, 'board', errors, dialogs);
    await board.setViewportSize(BOARD_1080);
    await waitForBoardConnected(board);

    await host.locator('#teamAName').fill('Lightning');
    await host.locator('#teamBName').fill('Thunder');
    await host.locator('#teamAKey').press('q');
    await host.locator('#teamBKey').press('p');
    await expect(host.locator('#teamAKey')).toHaveValue('q');
    await expect(host.locator('#teamBKey')).toHaveValue('p');
    await expect(boardTeamName(board, 'A')).toHaveText('Lightning');
    await expect(boardTeamName(board, 'B')).toHaveText('Thunder');
    await expect(host.getByTestId('host-score-A')).toContainText('Lightning');

    await host.locator('#teamBKey').press('q');
    await expect(host.getByTestId('buzzer-key-warning')).toBeVisible();
    await expect(host.locator('#teamBKey')).toHaveValue('p');
    await capture(host, testInfo, 'host-setup-configured');
    await capture(board, testInfo, 'board-setup-connected');

    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    // The configured keys are the ones that buzz.
    await host.getByTestId('open-buzzers').click();
    await host.keyboard.press('a');
    await host.keyboard.press('l');
    await expectPhase(host, 'FACE_OFF');
    await host.keyboard.press('p');
    await expect(board.getByTestId('board-status-strip')).toContainText(/Buzzed first:\s*Thunder/i);
    expect(dialogs).toEqual([]);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('host and board complete a scored round without layout or runtime failures', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const game = await openGame(context);
    const { host, board } = game;

    await expect(host.getByRole('heading', { name: 'Host Console' })).toBeVisible();
    await expect(board.getByTestId('board-idle')).toContainText(/Get ready to play/i);
    await expect(board.getByText(/Waiting for question/i)).toHaveCount(0);

    await importSample(host);
    await loadFromLibrary(host, KITCHEN);
    await expect(board.locator('.answer-slot-container')).toHaveCount(8);
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-question-loaded-hidden');
    await host.getByTestId('show-question').click();
    await expect(board.getByTestId('board-question')).toHaveText(KITCHEN);
    await capture(board, testInfo, 'board-question-loaded');

    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    await capture(board, testInfo, 'board-face-off-armed');

    await host.keyboard.press('a');
    await expect(host.getByTestId('next-step-text')).toContainText('Buzzed first: Team A.');
    await capture(board, testInfo, 'board-face-off-winner');
    await host.getByTestId('decision-play').click();
    await capture(board, testInfo, 'board-play-decision');
    await capture(host, testInfo, 'host-active-round');

    await reveal(host, 'Refrigerator');
    await expect(host.getByTestId('round-bank')).toContainText('45');
    await expect(boardBank(board)).toHaveText('45');
    await capture(board, testInfo, 'board-first-answer-revealed');

    await addStrikes(host, 3);
    await expect(boardStrikes(board)).toHaveCount(3);
    await expectStrikes(host, 3);
    await expect(host.getByTestId('add-strike')).toBeDisabled();
    await capture(board, testInfo, 'board-three-strikes');

    await host.getByTestId('steal-missed').click();
    await expect(boardScore(board, 'A')).toHaveText('45');
    await expect(board.getByTestId('board-round-result')).toContainText(/No steal\s*45 points to\s*Team A/i);
    await expectBoardFits(board);
    await capture(board, testInfo, 'board-round-awarded');
    await capture(host, testInfo, 'host-round-over');

    // Clearing the board is explicit and returns to the title card between rounds.
    await host.getByTestId('clear-round').click();
    await expectPhase(host, 'BETWEEN_ROUNDS');
    await expect(board.getByTestId('board-idle')).toContainText(/Round 2 coming up/i);
    await expect(boardScore(board, 'A')).toHaveText('45');
    await capture(board, testInfo, 'board-between-rounds');
    expectNoErrors(game);
  });
});
