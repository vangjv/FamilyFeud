import { expect, type BrowserContext, type Locator, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';

/**
 * Shared helpers for the host + board end-to-end suite.
 *
 * Every test opens /host and /board in ONE browser context (BroadcastChannel only
 * works inside a context) and drives the host the way a person would: through the
 * next-step bar, the answer sheet and the keyboard.
 */

export const HOST_DESKTOP = { width: 1440, height: 900 } as const;
export const HOST_LAPTOP = { width: 1280, height: 720 } as const;
export const BOARD_1080 = { width: 1920, height: 1080 } as const;
export const BOARD_4K = { width: 3840, height: 2160 } as const;

/** Stage gold: the board's accent colour. */
export const GOLD = 'rgb(245, 197, 24)';

/** Confirm clicks sooner than this after the prompt appears are ignored by the app. */
export const CONFIRM_GUARD_MS = 350;
/** A second Add Strike inside this window is ignored by the app. */
export const STRIKE_DEBOUNCE_MS = 400;

export const SAMPLE_FILE = path.resolve(process.cwd(), 'public', 'sample-questions.json');

/** The five questions in public/sample-questions.json, answers in board order. */
export const SAMPLE = {
  kitchen: {
    text: 'Name something you find in a kitchen',
    answers: [
      ['Refrigerator', 45],
      ['Stove', 32],
      ['Sink', 18],
      ['Microwave', 5],
    ],
  },
  pet: {
    text: 'Name a popular pet',
    answers: [
      ['Dog', 65],
      ['Cat', 28],
      ['Fish', 4],
      ['Bird', 3],
    ],
  },
  feet: {
    text: 'Name something you wear on your feet',
    answers: [
      ['Shoes', 58],
      ['Socks', 32],
      ['Sandals', 7],
      ['Boots', 3],
    ],
  },
  fruit: {
    text: 'Name a red fruit',
    answers: [
      ['Apple', 48],
      ['Strawberry', 35],
      ['Cherry', 12],
      ['Watermelon', 5],
    ],
  },
  bed: {
    text: 'Name something you do before bed',
    answers: [
      ['Brush teeth', 52],
      ['Read', 23],
      ['Watch TV', 15],
      ['Take shower', 10],
    ],
  },
} as const;

export type SampleKey = keyof typeof SAMPLE;

export interface Game {
  host: Page;
  board: Page;
  /** Unexpected console errors, page errors and blocking dialogs from every watched page. */
  errors: string[];
  /** Types of every dialog seen (only `beforeunload` is ever expected). */
  dialogs: string[];
}

/**
 * Collects console errors and uncaught page errors, and treats any `alert`,
 * `confirm` or `prompt` as a failure. The browser's own `beforeunload` prompt is
 * the one expected dialog: it is recorded and accepted so reloads can proceed.
 */
export function watchPage(page: Page, label: string, errors: string[], dialogs: string[] = []): void {
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`${label} console: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    errors.push(`${label} page: ${error.message}`);
  });
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.type());
    if (dialog.type() === 'beforeunload') {
      void dialog.accept().catch(() => undefined);
      return;
    }
    errors.push(`${label} dialog (${dialog.type()}): ${dialog.message()}`);
    void dialog.dismiss().catch(() => undefined);
  });
}

export function expectNoErrors(game: Pick<Game, 'errors'>): void {
  expect(game.errors, game.errors.join('\n')).toEqual([]);
}

export async function waitForBoardConnected(board: Page): Promise<void> {
  await expect(board.locator('.board-main[data-connection="connected"]')).toBeVisible({
    timeout: 7_000,
  });
}

/** Opens /host and /board together and waits until the board follows the host. */
export async function openGame(
  context: BrowserContext,
  options: {
    hostViewport?: { width: number; height: number };
    boardViewport?: { width: number; height: number };
  } = {},
): Promise<Game> {
  const errors: string[] = [];
  const dialogs: string[] = [];
  const host = await context.newPage();
  const board = await context.newPage();
  watchPage(host, 'host', errors, dialogs);
  watchPage(board, 'board', errors, dialogs);

  await host.setViewportSize(options.hostViewport ?? HOST_DESKTOP);
  await board.setViewportSize(options.boardViewport ?? BOARD_1080);
  await host.goto('/host');
  await expect(host.getByTestId('host-active')).toBeVisible();
  await board.goto('/board');
  await waitForBoardConnected(board);
  return { host, board, errors, dialogs };
}

// ── Navigation ───────────────────────────────────────────────────────────────

export async function openTab(host: Page, tab: 'Game Control' | 'Questions' | 'Setup'): Promise<void> {
  const target = host.getByRole('tab', { name: new RegExp(tab, 'i') });
  if ((await target.getAttribute('aria-selected')) !== 'true') {
    await target.click();
  }
  await expect(target).toHaveAttribute('aria-selected', 'true');
}

/** The plain-language phase label carries the machine-readable phase on the bar. */
export async function expectPhase(host: Page, phase: string): Promise<void> {
  await expect(host.getByTestId('next-step')).toHaveAttribute('data-phase', phase);
}

export async function expectBoardPhase(board: Page, phase: string): Promise<void> {
  await expect(board.locator('.board-main')).toHaveAttribute('data-phase', phase);
}

// ── Questions ────────────────────────────────────────────────────────────────

export async function importFile(host: Page, file: string | { name: string; json: unknown }): Promise<void> {
  await openTab(host, 'Questions');
  const input = host.locator('#fileInput');
  if (typeof file === 'string') {
    await input.setInputFiles(file);
  } else {
    await input.setInputFiles({
      name: file.name,
      mimeType: 'application/json',
      buffer: Buffer.from(typeof file.json === 'string' ? file.json : JSON.stringify(file.json)),
    });
  }
  await expect(host.getByTestId('import-result')).toBeVisible();
}

export async function importSample(host: Page): Promise<void> {
  await importFile(host, SAMPLE_FILE);
  await expect(host.getByTestId('import-result')).toContainText(/Imported:\s*5 questions/);
}

/** Filters the (virtual-scrolled) library to rows matching `text` and returns the exact row. */
export async function findLibraryRow(host: Page, text: string): Promise<Locator> {
  await openTab(host, 'Questions');
  await host.getByTestId('library-search').fill(text);
  const row = host
    .getByTestId('library-row')
    .filter({ has: host.locator('.question-text', { hasText: new RegExp(`^\\s*${escapeRegExp(text)}\\s*$`) }) })
    .first();
  await expect(row).toBeVisible();
  return row;
}

export async function clearLibrarySearch(host: Page): Promise<void> {
  await host.getByTestId('library-search').fill('');
}

/** Library "Load now" for one question, then back to the live console. */
export async function loadFromLibrary(host: Page, text: string): Promise<void> {
  const row = await findLibraryRow(host, text);
  await row.getByTestId('load-now').click();
  await clearLibrarySearch(host);
  await openTab(host, 'Game Control');
  await expectPhase(host, 'QUESTION_LOADED');
}

/** Adds questions to the end of the queue, in order. Stays on the Questions tab. */
export async function queueQuestions(host: Page, texts: readonly string[]): Promise<void> {
  for (const text of texts) {
    const row = await findLibraryRow(host, text);
    await row.getByTestId('queue-add').click();
    await expect(row.getByTestId('marker-queued')).toBeVisible();
  }
  await clearLibrarySearch(host);
}

export async function queueSamples(host: Page, keys: readonly SampleKey[]): Promise<void> {
  await queueQuestions(
    host,
    keys.map((key) => SAMPLE[key].text),
  );
}

// ── Live round ───────────────────────────────────────────────────────────────

export const revealButton = (host: Page, answer: string): Locator =>
  host.getByRole('button', { name: `Reveal ${answer}`, exact: true });

export async function reveal(host: Page, answer: string): Promise<void> {
  await revealButton(host, answer).click();
  await expect(host.getByRole('button', { name: `Revealed ${answer}`, exact: true })).toBeDisabled();
}

/** Second step of an inline confirmation; waits out the app's double-click guard. */
export async function confirmStep(host: Page): Promise<void> {
  const yes = host.getByTestId('step-confirm-yes');
  await expect(yes).toBeVisible();
  await host.waitForTimeout(CONFIRM_GUARD_MS + 80);
  await yes.click();
  await expect(yes).toHaveCount(0);
}

export async function expectStrikes(host: Page, count: number): Promise<void> {
  await expect(host.getByTestId('strike-count')).toHaveAttribute('data-strikes', String(count));
}

/** Adds strikes one at a time, respecting the app's 400 ms double-click guard. */
export async function addStrikes(host: Page, howMany: number): Promise<void> {
  const before = Number(await host.getByTestId('strike-count').getAttribute('data-strikes'));
  for (let index = 1; index <= howMany; index += 1) {
    await host.getByTestId('add-strike').click();
    await expectStrikes(host, before + index);
    if (index < howMany) {
      await host.waitForTimeout(STRIKE_DEBOUNCE_MS + 60);
    }
  }
}

export interface FaceOffOptions {
  /** Key pressed on the host keyboard, or a team to give control to by hand. */
  buzz?: string;
  giveControl?: 'A' | 'B';
  decision?: 'play' | 'pass' | null;
  /** Click "Show question" before opening the buzzers (default true). */
  showQuestion?: boolean;
}

/** QUESTION_LOADED → (show) → open buzzers → buzz / give control → Play / Pass. */
export async function faceOff(host: Page, options: FaceOffOptions = {}): Promise<void> {
  const { buzz = 'a', giveControl, decision = 'play', showQuestion = true } = options;
  await expectPhase(host, 'QUESTION_LOADED');
  if (showQuestion) {
    await host.getByTestId('show-question').click();
    await expect(host.getByTestId('question-visibility')).toHaveAttribute('aria-pressed', 'true');
  }
  if (giveControl) {
    await host.getByTestId(`give-control-${giveControl}`).click();
  } else {
    await host.getByTestId('open-buzzers').click();
    await expect(host.getByTestId('buzzers-open')).toBeVisible();
    await host.keyboard.press(buzz);
  }
  await expectPhase(host, 'DECISION');
  if (decision) {
    await host.getByTestId(decision === 'play' ? 'decision-play' : 'decision-pass').click();
    await expectPhase(host, 'PLAYING');
  }
}

/**
 * Imports the sample pack, loads one sample question and takes it to PLAYING
 * (team A buzzes with "a" and plays, unless told otherwise).
 */
export async function startSampleRound(
  game: Game,
  key: SampleKey = 'kitchen',
  options: FaceOffOptions = {},
): Promise<void> {
  await importSample(game.host);
  await loadFromLibrary(game.host, SAMPLE[key].text);
  await faceOff(game.host, options);
}

/** Award the bank to the playing team from the next-step bar (confirming when asked). */
export async function award(host: Page, options: { confirm?: boolean } = {}): Promise<void> {
  await host.getByTestId('award-points').click();
  if (options.confirm) {
    await confirmStep(host);
  }
  await expectPhase(host, 'ROUND_ENDED');
}

// ── Board reads ──────────────────────────────────────────────────────────────

export const boardScore = (board: Page, team: 'A' | 'B'): Locator =>
  board.locator(`.side-panel.${team === 'A' ? 'left' : 'right'} .team-points`);

export const boardTeamName = (board: Page, team: 'A' | 'B'): Locator =>
  board.locator(`.side-panel.${team === 'A' ? 'left' : 'right'} .team-name-text`);

export const boardTile = (board: Page, index: number): Locator =>
  board.locator('.answer-slot-container').nth(index);

export const boardStrikes = (board: Page): Locator => board.locator('.strike-symbol.active');

export const boardBank = (board: Page): Locator => board.locator('.round-score-display .value');

export const hostScore = (host: Page, team: 'A' | 'B'): Locator =>
  host.getByTestId(`host-score-${team}`).locator('.team-points');

// ── Layout checks ────────────────────────────────────────────────────────────

/** The board document must never scroll and its regions must sit inside the viewport. */
export async function expectBoardFits(board: Page): Promise<void> {
  const fit = await board.evaluate(() => {
    const required = [
      '.board-main',
      '.stage',
      '.side-panel',
      '.center-panel',
      '.question-display',
      '.answer-board',
      '.answer-slot-container',
      'app-strike-indicator',
      'app-team-score',
      'app-idle-card',
      'app-winner-card',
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
    expect(rect.left, `${rect.selector} left`).toBeGreaterThanOrEqual(-0.5);
    expect(rect.top, `${rect.selector} top`).toBeGreaterThanOrEqual(-0.5);
    expect(rect.right, `${rect.selector} right`).toBeLessThanOrEqual(fit.width + 0.5);
    expect(rect.bottom, `${rect.selector} bottom`).toBeLessThanOrEqual(fit.height + 0.5);
  }
}

export interface TextFit {
  selector: string;
  text: string;
  inside: boolean;
  clipped: boolean;
  detail: string;
}

/**
 * Measures TEXT, not page scroll: each `text` element's rendered box must lie
 * inside its `panel` ancestor and the viewport, and must not be cut off by its own
 * overflow (scroll size larger than client size). The stage hides overflow, so
 * "the page does not scroll" proves nothing about clipped text.
 */
export async function measureText(
  board: Page,
  pairs: readonly { text: string; panel: string }[],
): Promise<TextFit[]> {
  return board.evaluate((items) => {
    const results: { selector: string; text: string; inside: boolean; clipped: boolean; detail: string }[] = [];
    for (const item of items) {
      const elements = Array.from(document.querySelectorAll<HTMLElement>(item.text));
      if (elements.length === 0) {
        results.push({ selector: item.text, text: '', inside: false, clipped: true, detail: 'not found' });
      }
      for (const element of elements) {
        const panel = element.closest<HTMLElement>(item.panel);
        const range = document.createRange();
        range.selectNodeContents(element);
        const glyphs = range.getBoundingClientRect();
        const box = panel?.getBoundingClientRect();
        const tolerance = 1;
        const inside =
          !!box &&
          glyphs.width > 0 &&
          glyphs.left >= box.left - tolerance &&
          glyphs.right <= box.right + tolerance &&
          glyphs.top >= box.top - tolerance &&
          glyphs.bottom <= box.bottom + tolerance &&
          glyphs.left >= -tolerance &&
          glyphs.top >= -tolerance &&
          glyphs.right <= window.innerWidth + tolerance &&
          glyphs.bottom <= window.innerHeight + tolerance;
        const clipped =
          element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1;
        results.push({
          selector: item.text,
          text: (element.textContent ?? '').trim().slice(0, 40),
          inside,
          clipped,
          detail: box
            ? `glyphs ${Math.round(glyphs.left)},${Math.round(glyphs.top)}–${Math.round(glyphs.right)},${Math.round(glyphs.bottom)} in ${item.panel} ${Math.round(box.left)},${Math.round(box.top)}–${Math.round(box.right)},${Math.round(box.bottom)}; scroll ${element.scrollWidth}x${element.scrollHeight} client ${element.clientWidth}x${element.clientHeight}`
            : `no ${item.panel} ancestor`,
        });
      }
    }
    return results;
  }, pairs);
}

export async function expectTextFits(
  board: Page,
  pairs: readonly { text: string; panel: string }[],
): Promise<void> {
  await expect
    .poll(
      async () =>
        (await measureText(board, pairs))
          .filter((fit) => !fit.inside || fit.clipped)
          .map((fit) => `${fit.selector} "${fit.text}": ${fit.detail}`),
      { message: 'text must be fully inside its panel and not clipped', timeout: 5_000 },
    )
    .toEqual([]);
}

/** True when the page (not an inner list) needs vertical or horizontal scrolling. */
export async function pageScrolls(page: Page): Promise<{ x: boolean; y: boolean }> {
  return page.evaluate(() => ({
    x: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    y: document.documentElement.scrollHeight > document.documentElement.clientHeight + 1,
  }));
}

/** Asserts each locator is fully inside the viewport without scrolling anything. */
export async function expectInViewport(page: Page, locators: readonly Locator[]): Promise<void> {
  for (const locator of locators) {
    await expect(locator).toBeVisible();
    await expect(locator).toBeInViewport({ ratio: 1 });
  }
}

// ── Evidence ─────────────────────────────────────────────────────────────────

/** Waits for finite animations to end, then saves a checkpoint screenshot. */
/** Waits until every finite CSS animation on the page has finished (2.5 s cap). */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document.getAnimations().filter((animation) => {
      const iterations = animation.effect?.getTiming().iterations;
      return animation.playState === 'running' && iterations !== Infinity;
    });
    await Promise.race([
      Promise.all(finite.map((animation) => animation.finished.catch(() => undefined))),
      new Promise((resolve) => setTimeout(resolve, 2_500)),
    ]);
  });
}

export async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await settle(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
