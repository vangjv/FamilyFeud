import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { readFile } from 'node:fs/promises';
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
  await page.evaluate(async () => {
    const finiteAnimations = document.getAnimations().filter((animation) => {
      const iterations = animation.effect?.getTiming().iterations;
      return animation.playState === 'running' && iterations !== Infinity;
    });
    await Promise.all(finiteAnimations.map((animation) => animation.finished.catch(() => undefined)));
  });
  await page.screenshot({
    path: testInfo.outputPath(`${name}.png`),
    fullPage: true,
  });
}

test.describe('synchronized game quality gate', () => {
  test('bundled questions are playable without a file and a custom template remains available', async ({
    context,
  }, testInfo) => {
    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);

    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    await expect(host.getByText(/Built-in questions are ready to play/i)).toBeVisible();
    await expect(host.getByText(/Total Questions:\s*1828/i)).toBeVisible();

    const downloadPromise = host.waitForEvent('download');
    await host.getByRole('link', { name: /Download questions\.json template/i }).click();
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

    await host.locator('.question-list .load-button').first().click();
    await expect(
      board.getByRole('heading', { name: 'Name something you associate with Egypt' })
    ).toBeVisible();
    await capture(host, testInfo, 'host-bundled-question-library');
    await capture(board, testInfo, 'board-bundled-question-loaded');

    await host.setViewportSize({ width: 1280, height: 720 });
    await expect(
      host.getByRole('link', { name: /Download questions\.json template/i })
    ).toBeVisible();
    await capture(host, testInfo, 'host-bundled-question-library-1280x720');

    await board.setViewportSize({ width: 3840, height: 2160 });
    const boardDimensions = await board.evaluate(() => ({
      documentHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));
    expect(boardDimensions.documentHeight).toBeLessThanOrEqual(boardDimensions.viewportHeight);
    expect(boardDimensions.documentWidth).toBeLessThanOrEqual(boardDimensions.viewportWidth);
    await capture(board, testInfo, 'board-bundled-question-loaded-4k');

    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await expect(host.getByText(/Imported:\s*5 questions/i)).toBeVisible();
    await expect(host.getByText(/Total Questions:\s*1833/i)).toBeVisible();
    await expect(host.locator('.question-list .question-text').first()).toHaveText(
      'Name something you find in a kitchen'
    );

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('board popup can recover after closure and host warns before active-game navigation', async ({ context }) => {
    test.setTimeout(90_000);
    const host = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    await host.setViewportSize({ width: 1440, height: 900 });
    await host.goto('/host');
    const initialBoardPromise = host.waitForEvent('popup');
    await host.getByRole('button', { name: /Open Board Window/i }).click();
    const board = await initialBoardPromise;
    collectUnexpectedErrors(board, 'board', unexpectedErrors);
    await board.setViewportSize({ width: 1920, height: 1080 });
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toBeVisible();

    await board.close();
    const reopenedBoardPromise = host.waitForEvent('popup');
    await host.getByRole('button', { name: /Open Board Window/i }).click();
    const reopenedBoard = await reopenedBoardPromise;
    collectUnexpectedErrors(reopenedBoard, 'reopened board', unexpectedErrors);
    await reopenedBoard.setViewportSize({ width: 1920, height: 1080 });
    await expect(reopenedBoard.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toBeVisible({ timeout: 7_000 });

    const warning = host.waitForEvent('dialog');
    await host.close({ runBeforeUnload: true });
    const dialog = await warning;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('host is keyboard operable and board accessibility modes remain usable', async ({ context }) => {
    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);
    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await host.getByRole('tab', { name: /Setup/i }).click();
    await host.getByRole('switch', { name: /High Contrast Mode/i }).click();
    await expect(board.locator('.board-main.high-contrast')).toBeVisible();
    await host.getByRole('switch', { name: /Large Text Mode/i }).click();
    await expect(board.locator('.board-main.large-text')).toBeVisible();
    await host.keyboard.press('Tab');
    const focused = await host.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      return !!active && active.matches('button, input, [role="tab"], [role="switch"]');
    });
    expect(focused).toBeTruthy();
    await expect(host.getByRole('button', { name: /Open Board Window/i })).toBeVisible();
    await expect(host.getByRole('switch', { name: /Show Connection Status/i })).toBeVisible();
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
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

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);
    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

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
      soundPaths.map((soundPath) => ({
        path: soundPath,
        ok: true,
        contentType: 'audio/mpeg',
      })),
    );

    const soundboard = host.locator('.soundboard');
    await soundboard.scrollIntoViewIfNeeded();
    await expect(soundboard).toBeVisible();

    for (const label of [
      'Theme',
      'Good Answer',
      'Strike',
      'Try Again',
      'Applause',
      'Fast Money Reveal',
    ]) {
      await soundboard.getByRole('button', { name: `Play ${label}`, exact: true }).click();
      await expect(
        soundboard.getByRole('button', { name: `Pause ${label}`, exact: true }),
      ).toBeVisible();
      await soundboard.getByRole('button', { name: `Pause ${label}`, exact: true }).click();
    }

    await soundboard.getByRole('button', { name: 'Play Theme', exact: true }).click();
    await capture(host, testInfo, 'host-soundboard-theme-playing-1440x900');
    await soundboard.getByRole('button', { name: /Stop soundboard playback/i }).click();
    await expect(
      soundboard.getByRole('button', { name: 'Play Theme', exact: true }),
    ).toBeVisible();

    await soundboard.getByRole('button', { name: /Mute sound cues/i }).click();
    await expect(host.getByRole('button', { name: /Unmute sound cues/i })).toBeVisible();
    const volume = soundboard.getByLabel('Volume', { exact: true });
    await volume.fill('0.2');
    await expect(volume).toHaveValue('0.2');
    await soundboard.getByRole('button', { name: /Unmute sound cues/i }).click();
    await expect(host.getByRole('button', { name: /Mute sound cues/i })).toBeVisible();
    await capture(host, testInfo, 'host-soundboard-1440x900');

    await host.setViewportSize({ width: 1280, height: 720 });
    await soundboard.scrollIntoViewIfNeeded();
    await expect(
      soundboard.getByRole('button', { name: 'Play Fast Money Reveal', exact: true }),
    ).toBeVisible();
    await capture(host, testInfo, 'host-soundboard-1280x720');
    await host.evaluate(() => {
      (
        window as Window & {
          __audioEvents: Array<{ type: 'play' | 'pause'; path: string }>;
        }
      ).__audioEvents.length = 0;
    });

    await host.getByRole('tab', { name: /Questions/i }).click();
    await host.locator('.question-list .load-button').first().click();
    await host.getByRole('tab', { name: /Game Control/i }).click();

    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await host.keyboard.press('a');
    await expect(host.getByText(/Team A won the face-off/i)).toBeVisible();
    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await host
      .locator('app-answer-control-panel')
      .getByRole('button', { name: 'Reveal', exact: true })
      .first()
      .click();
    await host.getByRole('button', { name: /Add Strike/i }).click();

    const audioEvents = await host.evaluate(
      () =>
        (
          window as Window & {
            __audioEvents: Array<{ type: 'play' | 'pause'; path: string }>;
          }
        ).__audioEvents,
    );
    expect(audioEvents).toContainEqual({ type: 'play', path: '/sounds/good-answer.mp3' });
    expect(audioEvents).toContainEqual({ type: 'play', path: '/sounds/strike.mp3' });
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('visual and motion milestone states use the approved palette and finite feedback', async ({ context }, testInfo) => {
    test.setTimeout(90_000);
    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);
    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' })).toBeVisible();
    await expect(board.locator('.board-header h1')).toHaveCSS('color', 'rgb(255, 215, 0)');
    await expect(board.locator('.answer-slot-container').first().locator('.front')).toHaveCSS('border-top-color', 'rgb(255, 215, 0)');

    await host.getByRole('tab', { name: /Game Control/i }).click();
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await host.keyboard.press('a');
    await expect(board.locator('.buzzed')).toBeVisible();
    await expect.poll(() => board.locator('.buzzed').evaluate((element) => element.getAnimations().some((animation) => animation.playState === 'running'))).toBeTruthy();
    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await expect(board.locator('.decision-display')).toBeVisible();

    await host.locator('app-answer-control-panel').getByRole('button', { name: 'Reveal' }).first().click();
    await expect.poll(() => board.locator('.flipper').first().evaluate((element) => element.getAnimations().some((animation) => animation.playState === 'running'))).toBeTruthy();
    const addStrike = host.getByRole('button', { name: /Add Strike/i });
    await addStrike.click();
    await expect.poll(() => board.locator('.strike-symbol.active').first().evaluate((element) => element.getAnimations().some((animation) => animation.playState === 'running'))).toBeTruthy();
    await addStrike.click();
    await addStrike.click();
    await expect(board.getByText(/Team B has a chance to STEAL/i)).toBeVisible();
    await expect(board.locator('.strike-symbol.active')).toHaveCount(3);
    await expect(board.locator('.answer-slot-container').first().getByText('REFRIGERATOR')).toBeVisible();
    await expect(board.locator('.decision-content.steal')).toHaveCSS('border-top-color', 'rgb(255, 215, 0)');
    await capture(board, testInfo, 'board-visual-motion-steal');

    await host.getByRole('button', { name: /Missed steal.*Team A/i }).click();
    await expect(board.locator('app-team-score').first().locator('.team-points')).toHaveText('45');
    await capture(board, testInfo, 'board-visual-motion-award');
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('host primary controls stay reachable at required desktop viewports', async ({ context }, testInfo) => {
    test.setTimeout(90_000);

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);
    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await host.getByRole('tab', { name: /Game Control/i }).click();

    const orderedControls = host.locator('[data-control-order]');
    await expect(orderedControls).toHaveCount(3);
    await expect.poll(() =>
      orderedControls.evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('data-control-order')),
      ),
    ).toEqual(['game-controls', 'face-off-control', 'board-display']);
    await expect(
      host
        .locator('[data-control-order="game-controls"]')
        .locator('mat-card-title'),
    ).toContainText('Game Controls');
    const combinedControl = host.locator('[data-control-order="face-off-control"]');
    await expect(
      combinedControl.locator('mat-card-title').first(),
    ).toContainText('Face-Off, Score & Strike Control');
    await expect(combinedControl.locator('app-score-control-panel')).toHaveCount(1);
    await expect(host.locator('.game-controls-grid > app-score-control-panel')).toHaveCount(0);

    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await host.keyboard.press('a');
    await host.getByRole('button', { name: /^PLAY$/i }).click();

    const reveal = host.locator('app-answer-control-panel').getByRole('button', { name: 'Reveal' }).first();
    const addStrike = host.getByRole('button', { name: /Add Strike/i });
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
      await host.setViewportSize(viewport);
      await expect(host.getByRole('heading', { name: /Family Feud Host/i })).toBeVisible();
      await expect(host.getByRole('tab', { name: /Game Control/i })).toBeVisible();
      await host
        .locator('[data-control-order="game-controls"]')
        .scrollIntoViewIfNeeded();
      await host.screenshot({
        path: testInfo.outputPath(`host-control-order-${viewport.width}x${viewport.height}.png`),
      });
      await reveal.scrollIntoViewIfNeeded();
      await expect(reveal).toBeVisible();
      await addStrike.scrollIntoViewIfNeeded();
      await expect(addStrike).toBeVisible();
      await host.keyboard.press('Tab');
      const focusVisible = await host.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        if (!active) return false;
        const style = getComputedStyle(active);
        return style.outlineStyle !== 'none' || style.boxShadow !== 'none';
      });
      expect(focusVisible).toBeTruthy();
      await host.screenshot({ path: testInfo.outputPath(`host-active-${viewport.width}x${viewport.height}.png`) });

      const boardDisplay = host.locator('[data-control-order="board-display"]');
      await boardDisplay.scrollIntoViewIfNeeded();
      await expect(boardDisplay.locator('mat-card-title')).toContainText('Board Display');
      await host.screenshot({
        path: testInfo.outputPath(`host-board-display-after-combined-${viewport.width}x${viewport.height}.png`),
      });
    }
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('projector board fits all gameplay regions at 1080p and 4K', async ({ context }, testInfo) => {
    test.setTimeout(90_000);

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);
    await host.setViewportSize({ width: 1440, height: 900 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await host.getByRole('tab', { name: /Game Control/i }).click();
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await host.keyboard.press('a');
    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await host.locator('app-answer-control-panel').getByRole('button', { name: 'Reveal' }).first().click();

    for (const viewport of [{ width: 1920, height: 1080 }, { width: 3840, height: 2160 }]) {
      await board.setViewportSize(viewport);
      const fit = await board.evaluate(() => {
        const required = ['.board-main', '.question-display', '.answer-board', 'app-strike-indicator', 'app-team-score'];
        const bounds = required.flatMap((selector) => Array.from(document.querySelectorAll(selector)).map((element) => {
          const rect = element.getBoundingClientRect();
          return { selector, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
        }));
        return {
          scrollX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          scrollY: document.documentElement.scrollHeight > document.documentElement.clientHeight,
          bounds,
          width: window.innerWidth,
          height: window.innerHeight,
        };
      });
      expect(fit.scrollX).toBeFalsy();
      expect(fit.scrollY).toBeFalsy();
      for (const rect of fit.bounds) {
        expect(rect.left, `${rect.selector} left`).toBeGreaterThanOrEqual(0);
        expect(rect.top, `${rect.selector} top`).toBeGreaterThanOrEqual(0);
        expect(rect.right, `${rect.selector} right`).toBeLessThanOrEqual(fit.width);
        expect(rect.bottom, `${rect.selector} bottom`).toBeLessThanOrEqual(fit.height);
      }
      await capture(board, testInfo, `board-projector-${viewport.width}x${viewport.height}`);
    }
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('board refresh restores state and clearly reports host loss', async ({ context }, testInfo) => {
    test.setTimeout(45_000);

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);

    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toBeVisible();

    await board.reload({ waitUntil: 'domcontentloaded' });
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toBeVisible();

    await host.close();
    await expect(board.getByText('Host window required', { exact: true })).toBeVisible({ timeout: 16_000 });
    await capture(board, testInfo, 'board-host-loss-reported');
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('three rounds apply clear multipliers and end with a synchronized winner', async ({
    context,
  }, testInfo) => {
    test.setTimeout(120_000);

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);

    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    const library = host.locator('app-question-library');
    await library.getByRole('button', { name: /Queue/i }).nth(3).click();

    for (let round = 1; round <= 3; round += 1) {
      await library.locator('.load-button').nth(round - 1).click();
      await host.getByRole('tab', { name: /Game Control/i }).click();
      await expect(host.getByText(new RegExp(`Round ${round} of 3.*×${round}`))).toBeVisible();
      if (round === 2) {
        await capture(board, testInfo, 'board-next-round');
      }
      await host.getByRole('button', { name: /Start Face-off/i }).click();
      await host.keyboard.press('a');
      await host.getByRole('button', { name: /^PLAY$/i }).click();
      await host.locator('app-answer-control-panel').getByRole('button', { name: 'Reveal' }).first().click();
      const rawRoundPoints = [45, 65, 58][round - 1];
      const scorePanel = host.locator('app-score-control-panel');
      await expect(scorePanel.locator('.round-points-info')).toContainText(
        `${rawRoundPoints} × ${round} = ${rawRoundPoints * round}`
      );
      if (round === 2) {
        await scorePanel.screenshot({
          path: testInfo.outputPath('host-round-2-multiplier.png'),
        });
      }
      await scorePanel.getByRole('button', { name: /Award to Team A/i }).click();
      if (round < 3) {
        await expect(host.getByText(new RegExp(`Round ${round + 1} of 3.*×${round + 1}`)))
          .toBeVisible();
        await host.getByRole('tab', { name: /Questions/i }).click();
      }
    }

    await expect(board.getByText(/Team A WINS THE GAME/i)).toBeVisible();
    await expect(board.getByText(/Final score 349 – 0/i)).toBeVisible();
    await expect(host.getByText(/Team A wins.*final score 349 to 0/i)).toBeVisible();
    await host.locator('.dashboard-content').evaluate((element) => element.scrollTo(0, 0));
    await host.locator('.tab-content').first().evaluate((element) => element.scrollTo(0, 0));
    await capture(host, testInfo, 'host-game-completion');
    await host.getByRole('tab', { name: /Questions/i }).click();
    const gameOverQueue = host.locator('app-question-queue');
    await expect(gameOverQueue.getByText(/1 question in queue/i)).toBeVisible();
    await expect(gameOverQueue.getByRole('button', { name: /Next Question/i })).toBeDisabled();
    await capture(host, testInfo, 'host-game-over-queue-disabled');
    await capture(board, testInfo, 'board-game-winner');
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('awards a round once to the playing team and synchronizes manual score corrections', async ({
    context,
  }) => {
    test.setTimeout(90_000);

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);

    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await host.getByRole('tab', { name: /Game Control/i }).click();
    const scorePanel = host.locator('app-score-control-panel');
    await expect(scorePanel.getByRole('button', { name: /Award to Team/i })).toHaveCount(0);
    const addStrike = scorePanel.getByRole('button', { name: /Add Strike/i });
    await expect(addStrike).toBeDisabled();

    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await expect(addStrike).toBeDisabled();
    await host.keyboard.press('a');
    await expect(addStrike).toBeDisabled();
    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await expect(addStrike).toBeEnabled();
    await host.locator('app-answer-control-panel').getByRole('button', { name: 'Reveal' }).first().click();
    await expect(scorePanel.getByRole('button', { name: /Award to Team A/i })).toBeVisible();
    await expect(scorePanel.getByRole('button', { name: /Award to Team B/i })).toHaveCount(0);
    await scorePanel.getByRole('button', { name: /Award to Team A/i }).click();
    await expect(board.locator('app-team-score').first().locator('.team-points')).toHaveText('45');
    await expect(scorePanel.getByRole('button', { name: /Award to Team A/i })).toHaveCount(0);

    await scorePanel.getByLabel(/Team B Score/i).fill('12');
    await scorePanel.getByRole('button', { name: 'Update', exact: true }).last().click();
    await expect(board.locator('app-team-score').last().locator('.team-points')).toHaveText('12');
    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('third strike offers an explicit steal and awards only the resolved team', async ({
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
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await host.getByRole('tab', { name: /Game Control/i }).click();
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await host.keyboard.press('a');
    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await host.locator('app-answer-control-panel').getByRole('button', { name: 'Reveal' }).first().click();

    const addStrike = host.getByRole('button', { name: /Add Strike/i });
    await addStrike.click();
    await addStrike.click();
    await addStrike.click();
    await expect(addStrike).toBeDisabled();
    await expect(board.getByText(/Team B has a chance to STEAL/i)).toBeVisible();
    await expect(host.locator('app-score-control-panel'))
      .toContainText(/may steal\s+45 × 1 = 45 points/i);
    await expect(host.getByRole('button', { name: /Confirm steal for Team B/i })).toBeVisible();
    await expect(host.getByRole('button', { name: /Missed steal.*Team A/i })).toBeVisible();
    await capture(board, testInfo, 'board-steal-opportunity');
    await capture(host, testInfo, 'host-steal-scoring');

    await host.getByRole('button', { name: /Confirm steal for Team B/i }).click();
    await expect(board.locator('app-team-score').last().locator('.team-points')).toHaveText('45');
    await expect(board.getByText(/Waiting for question/i)).toBeVisible();

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('round reveals answers once in descending score order and totals them on both screens', async ({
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
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await host.getByRole('tab', { name: /Game Control/i }).click();

    const reveals = host.locator('app-answer-control-panel').getByRole('button', { name: 'Reveal' });
    await expect(reveals.first()).toBeDisabled();
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await expect(reveals.first()).toBeDisabled();
    await host.keyboard.press('a');
    await expect(reveals.first()).toBeEnabled();
    await host.getByRole('button', { name: /Reset Buzzers/i }).click();
    await expect(reveals.first()).toBeDisabled();
    await host.keyboard.press('a');
    await expect(reveals.first()).toBeEnabled();
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
      await host.setViewportSize(viewport);
      await reveals.first().scrollIntoViewIfNeeded();
      await expect(reveals.first()).toBeEnabled();
      await expect(host.getByRole('button', { name: /^PLAY$/i })).toBeEnabled();
      await expect(host.getByRole('button', { name: /^PASS$/i })).toBeEnabled();
      await capture(host, testInfo, `host-face-off-reveal-enabled-${viewport.width}x${viewport.height}`);
    }

    await reveals.nth(0).click();
    await expect(reveals.nth(0)).toBeDisabled();
    await expect(host.getByRole('button', { name: /^PLAY$/i })).toBeEnabled();
    await expect(host.getByRole('button', { name: /^PASS$/i })).toBeEnabled();
    await expect(host.locator('app-answer-control-panel .round-points-display')).toContainText('45');
    await expect(board.locator('.answer-slot-container').nth(0).getByText('REFRIGERATOR')).toBeVisible();
    await expect(board.locator('.answer-slot-container').nth(0).getByText('45', { exact: true })).toBeVisible();
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 3840, height: 2160 }]) {
      await board.setViewportSize(viewport);
      const fit = await board.evaluate(() => ({
        canScrollX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        canScrollY: document.documentElement.scrollHeight > document.documentElement.clientHeight,
      }));
      expect(fit.canScrollX).toBeFalsy();
      expect(fit.canScrollY).toBeFalsy();
      await capture(
        board,
        testInfo,
        `board-face-off-answer-revealed-before-decision-${viewport.width}x${viewport.height}`
      );
    }

    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await expect(reveals.nth(0)).toBeDisabled();
    await expect(reveals.nth(1)).toBeEnabled();

    await reveals.nth(1).click();
    await expect(host.locator('app-answer-control-panel .round-points-display')).toContainText('77');
    await expect(board.locator('.round-score-display .value')).toHaveText('77');
    await expect(board.locator('.answer-slot-container').nth(1).getByText('STOVE')).toBeVisible();
    await expect(board.getByText('Sink', { exact: true })).toHaveCount(0);

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('play and pass decisions identify the playing team on host and board', async ({ context }) => {
    test.setTimeout(90_000);

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);

    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await host.getByRole('tab', { name: /Game Control/i }).click();
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await host.keyboard.press('l');
    await host.getByRole('button', { name: /^PASS$/i }).click();

    await expect(host.getByText(/Team B chose PASS/i)).toBeVisible();
    await expect(host.getByText(/Team A is playing this round/i)).toBeVisible();
    await expect(board.getByText(/Team A is playing \(opponent passed\)/i)).toBeVisible();
    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toHaveCount(0);

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('face-off accepts only the first configured buzzer and reset re-arms both teams', async ({
    context,
  }) => {
    test.setTimeout(90_000);

    const host = await context.newPage();
    const board = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);
    collectUnexpectedErrors(board, 'board', unexpectedErrors);

    await host.setViewportSize({ width: 1440, height: 900 });
    await board.setViewportSize({ width: 1920, height: 1080 });
    await host.goto('/host');
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await host.locator('.question-list .load-button').first().click();
    await host.getByRole('tab', { name: /Game Control/i }).click();
    await host.getByRole('button', { name: /Start Face-off/i }).click();
    await expect(host.getByText(/Waiting for buzzer press/i)).toBeVisible();

    await host.keyboard.press('l');
    await expect(host.getByText(/Team B won the face-off/i)).toBeVisible();
    await host.keyboard.press('a');
    await expect(host.getByText(/Team B won the face-off/i)).toBeVisible();
    await expect(host.getByText(/Team A won the face-off/i)).toHaveCount(0);

    await host.getByRole('button', { name: /Reset Buzzers/i }).click();
    await expect(host.getByText(/Waiting for buzzer press/i)).toBeVisible();
    await host.keyboard.press('a');
    await expect(host.getByText(/Team A won the face-off/i)).toBeVisible();
    await expect(board.locator('app-team-score').first().locator('.buzzed-emoji')).toBeVisible();

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('queued question loads without exposing hidden answers on the board', async ({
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
    await board.goto('/board');
    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await expect(host.getByText(/Imported:\s*5 questions/i)).toBeVisible();

    const library = host.locator('app-question-library');
    await library.getByRole('button', { name: /Queue/i }).nth(0).click();
    await library.getByRole('button', { name: /Queue/i }).nth(1).click();
    const queue = host.locator('app-question-queue');
    await expect(queue.getByText(/2 questions in queue/i)).toBeVisible();
    const nextQuestion = queue.getByRole('button', { name: /Next Question/i });
    await expect(nextQuestion).toBeEnabled();
    await nextQuestion.click();
    await expect(queue.getByText(/1 question in queue/i)).toBeVisible();
    await expect(nextQuestion).toBeDisabled();

    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toBeVisible();
    await host.waitForTimeout(250);
    await expect(queue.getByText(/1 question in queue/i)).toBeVisible();
    await capture(host, testInfo, 'host-active-queue-disabled');
    await expect(board.locator('.answer-slot-container')).toHaveCount(8);
    await expect(board.getByText('Refrigerator', { exact: true })).toHaveCount(0);
    await expect(board.getByText('45', { exact: true })).toHaveCount(0);
    await capture(board, testInfo, 'board-queued-question-hidden-answers');

    await host.getByRole('tab', { name: /Game Control/i }).click();
    await host.getByRole('switch', { name: /Question Visible/i }).click();
    await expect(board.getByText(/4 answers on the board/i)).toBeVisible();
    await expect(board.getByRole('heading', { name: 'Name something you find in a kitchen' }))
      .toHaveCount(0);

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

  test('setup keeps team and buzzer configuration synchronized with the board', async ({
    context,
  }, testInfo) => {
    test.setTimeout(90_000);

    const host = await context.newPage();
    const unexpectedErrors: string[] = [];
    collectUnexpectedErrors(host, 'host', unexpectedErrors);

    await host.setViewportSize({ width: 1440, height: 900 });
    await host.goto('/host');
    await host.getByRole('tab', { name: /Setup/i }).click();

    const boardPromise = host.waitForEvent('popup');
    await host.getByRole('button', { name: /Open Board Window/i }).click();
    const board = await boardPromise;
    collectUnexpectedErrors(board, 'board', unexpectedErrors);
    await board.setViewportSize({ width: 1920, height: 1080 });
    await board.waitForLoadState('domcontentloaded');

    await expect(board.getByText('Connected', { exact: true })).toBeVisible({ timeout: 7_000 });
    await host.locator('#teamAName').fill('Lightning');
    await host.locator('#teamBName').fill('Thunder');
    await host.locator('#teamAKey').press('q');
    await host.locator('#teamBKey').press('p');
    await expect(host.locator('#teamAKey')).toHaveValue('q');
    await expect(host.locator('#teamBKey')).toHaveValue('p');
    await expect(board.locator('app-team-score').first().getByText('Lightning')).toBeVisible();
    await expect(board.locator('app-team-score').last().getByText('Thunder')).toBeVisible();

    await host.locator('#teamBKey').press('q');
    await expect(host.getByText(/cannot use the same key/i)).toBeVisible();
    await expect(host.locator('#teamBKey')).toHaveValue('p');
    await capture(host, testInfo, 'host-setup-configured');
    await capture(board, testInfo, 'board-setup-connected');

    await host.getByRole('tab', { name: /Questions/i }).click();
    const questionFile = path.resolve(process.cwd(), 'public', 'sample-questions.json');
    await host.locator('input[type="file"]').setInputFiles(questionFile);
    await expect(host.getByText(/Imported:\s*5 questions/i)).toBeVisible();

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });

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
    await capture(board, testInfo, 'board-face-off-winner');
    await host.getByRole('button', { name: /^PLAY$/i }).click();
    await capture(board, testInfo, 'board-play-decision');
    await capture(host, testInfo, 'host-active-round');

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

    await host.getByRole('button', { name: /Missed steal.*Team A/i }).click();
    await expect(board.locator('app-team-score').first().locator('.team-points')).toHaveText('45');
    await expect(board.getByText(/Waiting for question/i)).toBeVisible();
    await capture(board, testInfo, 'board-round-awarded');

    expect(unexpectedErrors, unexpectedErrors.join('\n')).toEqual([]);
  });
});
