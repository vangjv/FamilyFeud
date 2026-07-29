# Latest Iteration

## 2026-07-28 — Reveal Answers Before Play/Pass

- Criteria: P0-04 Play/pass and P0-05 Round play regression.
- Reproduction: after loading a question, starting face-off, and buzzing for Team A, the host
  exposed enabled `PLAY` and `PASS` buttons but all answer `Reveal` buttons remained disabled.
- Files changed:
  - `src/app/components/host/answer-control-panel/answer-control-panel.component.ts`
  - `src/app/services/game-state.service.ts`
  - `src/app/services/game-state.service.spec.ts`
  - `e2e/complete-round.spec.ts`
- Implementation: answer reveals are allowed in `DECISION` after a face-off winner is recorded
  and remain allowed in `PLAYING`. Reveals are still blocked before any winner and after buzzer
  reset; strikes and scoring remain blocked until play/pass establishes the playing team.
- Automated verification:
  - `npm run build`: passed with the existing bundle/component-style budget warnings.
  - `npm run test:unit`: passed, 12 tests.
  - focused standard Playwright run for `round reveals`: passed.
  - focused evidence Playwright run for `round reveals`: passed.
  - `npm run test:e2e`: passed, 16 tests.
  - `npm run test:evidence`: passed, 16 tests with retained screenshots, trace, and videos.
  - `git diff --check`: passed (line-ending notices only).
- Browser QA: in synchronized host and board tabs, reveals were disabled before the buzz,
  enabled after a valid buzz, disabled again after reset, and re-enabled after the next buzz.
  Revealing Refrigerator before a decision updated the round total to 45 on both screens while
  `PLAY` and `PASS` remained available. A separate exploratory run then chose `PASS`; the board
  retained the reveal and correctly showed Team B playing. Host and board page-error checks were
  empty, and the automated suites collected no unexpected console/page errors.
- Visual review: host checkpoints at 1440×900 and 1280×720 kept the reveal controls reachable;
  board checkpoints at 1920×1080 and 3840×2160 showed the revealed answer, total, winner signal,
  teams, and strikes without document scrolling or clipped required content.
- Evidence:
  `.artifacts/playwright/evidence/complete-round-synchronize-a029d-totals-them-on-both-screens-chromium-evidence/`
  (`trace.zip`, two WebM videos, and four required-viewport checkpoints).
- Next action: complete; no further P0/P1 regression is known.

## 2026-07-28 — README Current-State and Gameplay Guide

- Scope: documentation alignment after P0/P1 completion; no application behavior changed.
- File changed: `README.md`.
- Documentation now reflects Angular 20, the `/host` source-of-truth and read-only `/board`
  architecture, same-device `BroadcastChannel` requirement, actual Node/npm requirements,
  manual startup URLs, popup handling, team/buzzer setup, JSON import rules, queue behavior,
  face-off, play/pass, reveals, strikes, explicit steals, ×1/×2/×3 scoring, game over, reset,
  accessibility/audio settings, troubleshooting, architecture, and maintained verification
  commands.
- Removed stale claims that the server opens a browser automatically, tests are unmaintained,
  settings live on the board or persist in local storage, and Angular 19/Node 18 are current.
- Validation:
  - all README link targets resolve locally
  - `git diff --check`: passed
  - `npm run build`: passed with the existing bundle/style budget warnings
  - `npm run test:unit`: 10 passed
  - `npx playwright test --grep "three rounds apply clear multipliers"`: 1 passed
- Browser QA: a fresh host and board completed all three rounds with synchronized multipliers,
  final score, winner, and game-over queue guard; the test's console/page-error assertions passed.
- Checkpoint screenshots:
  `.artifacts/playwright/results/complete-round-synchronize-24cb9--with-a-synchronized-winner-chromium/`
- Retained complete-game video and trace:
  `.artifacts/playwright/evidence/complete-round-synchronize-24cb9--with-a-synchronized-winner-chromium-evidence/`
- Visual defects found: none; runtime files were unchanged.
- Next action: complete.

## 2026-07-28 — Code Review Fixes and Post-Review Verification

- Result: all six code-review findings were fixed and every P0/P1 criterion still passes twice
  from clean browser contexts.
- State safeguards:
  - queued questions are preserved when loading is rejected during an active round or after
    game over
  - strikes require the `PLAYING` phase and an active playing team
  - manual score corrections during `GAME_OVER` immediately recompute the winner or draw
- Host clarity:
  - active-round and game-over queue actions are disabled and guarded
  - award and steal controls show raw round points × multiplier = actual awarded points
  - between-round messaging pairs the upcoming round number with its matching multiplier
- Audio resilience: suspended `AudioContext.resume()` failures and asynchronous cue-scheduling
  failures are caught without blocking gameplay or creating unhandled rejections.
- Regression coverage: added focused unit tests for state and audio failure paths and synchronized
  browser assertions/screenshots for queue preservation, strike gating, multiplier presentation,
  steal scoring, manual score correction, and game-over queue behavior.
- Commands and results:
  - `npm run build`: passed
  - `npm run test:unit`: 10 passed
  - `npx playwright test --grep "queued question|awards a round once|three rounds apply|third strike offers"`:
    4 passed
  - `npm run test:e2e`: 16 passed
  - `npm run test:evidence`: 16 passed
  - `npm run verify`: passed twice; each pass contained 10 unit tests and 16 synchronized E2E tests
- Browser/visual review: host and board ran together with no collected console/page errors.
  Host controls remained reachable at 1440×900 and 1280×720; the board had no document scrolling
  or clipped required gameplay regions at 1920×1080 and 3840×2160. Active queue, round-2
  multiplier, steal, game completion, and game-over queue screenshots were reviewed directly.
- Evidence inventory: `.artifacts/playwright/evidence/` contains 16 traces, 33 page videos, and
  58 screenshots. The uninterrupted three-round game evidence is retained at
  `.artifacts/playwright/evidence/complete-round-synchronize-24cb9--with-a-synchronized-winner-chromium-evidence/video.webm`
  with its matching `trace.zip` and host/board milestone screenshots.
- Remaining warnings: Angular continues to report the existing initial-bundle and component-style
  budget warnings; there were no compilation, unit, browser assertion, console, or page-error
  failures.

## 2026-07-28 — Completion Verification

- Result: every P0/P1 item in `PLAN.md` is checked and passed twice from clean browser contexts.
- Cycle 1 commands: `npm run build`, `npm run test:unit` (10 passed), `npm run test:e2e`
  (16 passed), and `npm run test:evidence` (16 passed).
- Required repeat: `npm run verify` passed twice; each pass included 10 unit tests and all 16
  synchronized host/board E2E scenarios.
- Evidence inventory: all 16 evidence directories contain a trace and page video. The complete
  three-round workflow video/trace and the required connected setup, question, face-off winner,
  play decision, reveal, steal, award, next-round, and game-winner screenshots are retained under
  `.artifacts/playwright/evidence/`.
- Final note: builds continue to emit the pre-existing Angular bundle/style budget warnings, but
  there were no compilation, unit, browser assertion, console, or page-error failures.

## 2026-07-28 — P1-03/P1-04/P1-08 Visual, Motion, and Regression Evidence

- Criteria: P1-03 Visual system, P1-04 Motion, and P1-08 Visual regression.
- Reproduction and fix: an evidence screenshot exposed a board race in which a late compact
  delta could overwrite a newer full state, producing a steal prompt with stale strike/reveal
  content. The read-only board now renders only the host's complete `STATE_UPDATE` snapshots;
  compact events remain diagnostic notifications and cannot mutate board state.
- Implementation: the original deep-blue/gold panel system now has stable milestone screenshots;
  answer flip and strike effects use short native CSS transitions that browser checks can observe,
  and score awards receive a brief local emphasis. Screenshot capture waits for finite motion to
  settle, keeping review artifacts representative rather than mid-transition.
- Browser QA: the focused standard and evidence runs passed. They assert the gold header and
  answer-frame palette, a valid buzzer animation, answer-flip and strike animations, stable
  three-strike/revealed-answer steal state, and a correctly synchronized award.
- Commands: `npm run build`, `npx playwright test --grep "visual and motion"`, and the matching
  evidence run all passed (only existing Angular budget warnings).
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-072f8-palette-and-finite-feedback-chromium-evidence/`
- Next action: full build/unit/E2E/evidence verification from fresh browser contexts twice.

## 2026-07-28 — P1-07 Recovery

- Criterion: P1-07 Recovery.
- Files changed: `e2e/complete-round.spec.ts` and `PLAN.md`.
- Browser QA: opened board through the host, loaded a question, closed the popup, reopened it
  through the host control, and asserted the active question restored. Closing the active host
  with `runBeforeUnload` emitted a native beforeunload dialog, which the test dismissed.
- Commands: focused standard and evidence browser runs passed.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-8b3a5-fore-active-game-navigation-chromium-evidence/`
- Next action: P1-03/P1-04 visual and motion signoff, then P1-08 visual regression artifacts.

## 2026-07-28 — P1-06 Accessibility

- Criterion: P1-06 Accessibility.
- Files changed: `e2e/complete-round.spec.ts` and `PLAN.md`.
- Browser QA: keyboard focus reached an interactive host control; Open Board Window and all board
  settings use accessible role/name pairs; High Contrast and Large Text switches applied their
  board classes successfully. Text labels and icons communicate state beyond color alone.
- Commands: focused standard and evidence browser runs passed.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-55d94-ibility-modes-remain-usable-chromium-evidence/`
- Next action: P1-03/P1-04 visual and motion evidence, then P1-07 recovery.

## 2026-07-28 — P1-05 Audio

- Criterion: P1-05 Audio.
- Files changed: `src/app/services/audio.service.ts`, host board-setup component, buzzer,
  answer, and score control panels, `e2e/complete-round.spec.ts`, and `PLAN.md`.
- Implementation: original synthesized Web Audio cues cover buzz, reveal, strike, and award;
  mute and volume are exposed in host setup. The context is created only from a host action and
  failures are intentionally non-blocking, avoiding autoplay dependence and third-party music.
- Commands: `npm run build` passed; focused standard and evidence browser runs passed.
- Browser QA: mute, volume 0.2, and unmute all changed visible control state; a following face-off
  buzzer still worked with no asserted errors.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-77847--cues-without-blocking-play-chromium-evidence/`
- Next action: P1-03/P1-04 visual and motion review, then P1-06 accessibility.

## 2026-07-28 — P1-02 Host Fit

- Criterion: P1-02 Host fit.
- Files changed: `e2e/complete-round.spec.ts` and `PLAN.md`.
- Browser QA: at 1440×900 and 1280×720 during an active round, header and tab navigation remain
  visible; Reveal and Add Strike are reachable via the intended internal scroll area; keyboard
  focus is visible after tab navigation. Viewport screenshots were reviewed at both sizes.
- Commands: `npx playwright test --grep "host primary"` and the matching evidence run both passed.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-06ac8--required-desktop-viewports-chromium-evidence/`
- Next action: P1-03 Visual system — review and polish the board’s deep-blue/gold theatrical
  hierarchy, especially the current decision and steal states.

## 2026-07-28 — P1-01 Projector Fit

- Criterion: P1-01 Projector fit.
- Files changed: `e2e/complete-round.spec.ts` and `PLAN.md`.
- Browser QA: a partially revealed normal-play board was checked at 1920×1080 and 3840×2160.
  Assertions verified no document scroll and confirmed the board shell, question/decision region,
  answer board, strike indicator, and both score panels stayed within each viewport.
- Commands: `npx playwright test --grep "projector board"` and the matching evidence-config run
  both passed.
- Visual review: the reviewed 1080p checkpoint has clear hierarchy and no clipped gameplay region.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-2b52c-lay-regions-at-1080p-and-4K-chromium-evidence/`
- Next action: P1-02 Host fit — inspect active controls at 1440×900 and 1280×720, then address
  clipped or hard-to-reach host controls.

## 2026-07-28 — P0-10 Clean Execution

- Criterion: P0-10 Clean execution.
- Evidence: the 10-test standard and evidence suites passed from fresh browser contexts with no
  collected host or board console/page errors. The complete-game test runs through three scored
  rounds to a terminal winner; synchronized tests cover setup, queueing, face-off, play/pass,
  reveal, steal, scoring, refresh, and host loss.
- Commands: `npm run test:e2e` and `npm run test:evidence` both passed, 10 tests each.
- Next action: P1-01 Projector fit — test board geometry and screenshots at both required
  projector resolutions.

## 2026-07-28 — P0-09 Synchronization

- Criterion: P0-09 Synchronization.
- Files changed: `e2e/complete-round.spec.ts` and `PLAN.md`.
- Browser QA: loaded a question on host and board, reloaded the board (which requested and
  recovered full current state), closed the host, then waited through the heartbeat timeout for
  the board’s visible “Host Window Required” status. The board retained the last synchronized
  question state throughout host loss.
- Commands and outcomes:
  - `npx playwright test --grep "board refresh"`: passed.
  - `npm run test:e2e`: passed, 10 browser tests.
  - `npm run test:evidence`: passed, 10 browser tests with screenshots, traces, and videos.
- Visual review: the 1920×1080 host-loss checkpoint clearly uses a red host-required indicator
  without clipping the game board. No asserted host or board console/page errors occurred.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-59555-d-clearly-reports-host-loss-chromium-evidence/`
- Next action: P0-10 Clean execution — audit a full game under the complete suite and resolve any
  remaining runtime, control, or unrecoverable-state issues before P1 viewport work.

## 2026-07-28 — P0-08 Multi-round Game

- Criterion: P0-08 Multi-round game.
- Files changed: game and round models, `GameStateService`, host dashboard files, board main
  files, `e2e/complete-round.spec.ts`, and `PLAN.md`.
- Reproduction and fix: rounds previously had no count, multiplier, maximum, or terminal game
  state. The standard game now has three clearly displayed rounds (×1, ×2, ×3); award logic
  applies the active multiplier exactly once and produces `GAME_OVER` with Team A, Team B, or DRAW.
  The board ignores a legacy points delta that arrives after a terminal state so it cannot regress
  from game over to round ended.
- Commands and outcomes:
  - `npm run build`: passed (existing bundle/component style budget warnings only).
  - `npx playwright test --grep "three rounds"`: passed.
  - `npm run test:unit`: passed, 2 tests.
  - `npm run test:e2e`: passed, 9 browser tests.
  - `npm run test:evidence`: passed, 9 browser tests with screenshots, traces, and videos.
- Browser QA: three host-controlled rounds used ×1/×2/×3 and 45/65/58 answer values to reach a
  349–0 final. The board remained at the game-winner screen after the final award.
- Visual review: the 1920×1080 winner checkpoint keeps scores, status, and the winner card fully
  visible with no board scrolling.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-24cb9--with-a-synchronized-winner-chromium-evidence/`
- Next action: P0-09 Synchronization — test refresh/reopen restore and visibly communicate host
  loss on the board.

## 2026-07-28 — P0-07 Scoring

- Criterion: P0-07 Scoring.
- Files changed: `src/app/services/game-state.service.ts`, host score-control panel,
  `e2e/complete-round.spec.ts`, and `PLAN.md`.
- Reproduction and fix: score controls exposed both award targets before play began. Round awards
  now require `PLAYING` or the explicit `STEAL` resolution; during normal play the host shows only
  the active team's one award action. Clearing the round removes the action, preventing duplicate
  awards. Manual score override remains independently available and synchronized.
- Commands and outcomes:
  - `npm run build`: passed (existing bundle/component style budget warnings only).
  - `npx playwright test --grep "awards a round"`: passed.
  - `npm run test:unit`: passed, 2 tests.
  - `npm run test:e2e`: passed, 8 browser tests.
  - `npm run test:evidence`: passed, 8 browser tests with screenshots, traces, and videos.
- Browser QA: no award action before play; only Team A's award was offered while Team A played;
  one 45-point award cleared the round; a Team B score override to 12 propagated to the board.
  No asserted host or board console/page errors occurred.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-c86f0-es-manual-score-corrections-chromium-evidence/`
- Next action: P0-08 Multi-round game — add explicit round rules/multipliers and a game winner
  conclusion.

## 2026-07-28 — P0-06 Strikes and Steal

- Criterion: P0-06 Strikes and steal.
- Files changed: `src/app/models/{game-phase,round-phase,round}.ts`,
  `src/app/services/game-state.service.ts`, board question display files, host score-control
  panel, `e2e/complete-round.spec.ts`, and `PLAN.md`.
- Reproduction and fix: after three strikes the old host only disabled strike input and retained
  generic award buttons. The round now enters `STEAL`; the board names the opposing team and the
  host exposes only “Confirm steal” or “Missed steal — award <playing team>” actions.
- Commands and outcomes:
  - `npm run build`: passed (existing bundle/component style budget warnings only).
  - `npx playwright test --grep "third strike offers"`: passed.
  - `npm run test:unit`: passed, 2 tests.
  - `npx playwright test`: passed, 7 browser tests.
  - `npx playwright test --config=playwright.evidence.config.ts`: passed, 7 browser tests with
    screenshots, traces, and videos.
- Regression fixed: the pre-existing complete-round test initially timed out by trying the removed
  generic award action after three strikes; it now exercises the explicit missed-steal resolution.
- Visual review: at 1920×1080 the board steal checkpoint shows three strikes, one revealed answer,
  the score, both teams, and the named steal opportunity without clipping or scroll.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-6fd0f-ards-only-the-resolved-team-chromium-evidence/`
- Next action: P0-07 Scoring — gate normal awards to the current playing team, verify one-time
  award and manual correction synchronization.

## 2026-07-28 — P0-05 Round Play

- Criterion: P0-05 Round play.
- Files changed: `src/app/components/host/answer-control-panel/answer-control-panel.component.ts`,
  `src/app/services/game-state.service.ts`, `e2e/complete-round.spec.ts`, and `PLAN.md`.
- Reproduction and fix: answer controls were enabled after a question loaded, before a team had
  accepted play. The host now disables them until `PLAYING`, while the source-of-truth service
  rejects any reveal outside that phase.
- Commands and outcomes:
  - `npm run build`: passed (existing bundle/component style budget warnings only).
  - `npx playwright test --grep "round reveals"`: passed.
  - `npm run test:unit`: passed, 2 tests.
  - `npm run test:e2e`: passed, 6 browser tests.
  - `npm run test:evidence`: passed, 6 browser tests with screenshots, traces, and videos.
- Browser QA: 45-point Refrigerator revealed first, its button became disabled, 32-point Stove
  followed, and the round total reached 77 on both host and board. Unrevealed Sink remained absent
  from the board. The reviewed 1920×1080 checkpoint has no clipped required board region.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-a029d-totals-them-on-both-screens-chromium-evidence/`
- Next action: P0-06 Strikes and steal — provide an explicit steal state and unambiguous host
  resolution after the third strike.

## 2026-07-28 — P0-04 Play/Pass

- Criterion: P0-04 Play/pass.
- Files changed: `src/app/services/game-state.service.ts`,
  `src/app/components/host/buzzer-control-panel/buzzer-control-panel.component.{ts,html,scss}`,
  `e2e/complete-round.spec.ts`, and `PLAN.md`.
- Reproduction and fix: before this change, choosing PLAY or PASS advanced game state but left the
  board on the question and removed the host's decision prompt. Recording a decision now hides the
  question on the board so its established decision display appears; the host retains an explicit
  confirmation naming the winner's choice and the team now playing.
- Commands and outcomes:
  - `npm run build`: passed (existing bundle/component style budget warnings only).
  - `npx playwright test --grep "play and pass"`: passed.
  - `npm run test:unit`: passed, 2 tests.
  - `npm run test:e2e`: passed, 5 browser tests.
  - `npm run test:evidence`: passed, 5 browser tests with screenshots, traces, and videos.
- Browser QA: Team B won and passed, showing Team A as the playing team on both surfaces; the
  existing complete-round browser flow covers the PLAY decision. No asserted host or board
  console/page errors occurred.
- Next action: P0-05 Round play — verify score order, one-time reveals, cumulative round totals,
  and the reveal transition.

## 2026-07-28 — P0-03 Face-off

- Criterion: P0-03 Face-off.
- Files changed: `src/app/services/game-state.service.ts`, `e2e/complete-round.spec.ts`, and
  `PLAN.md`.
- Reproduction and fix: `BuzzerService` locked the keyboard after a valid buzz, but
  `GameStateService.recordFaceOffWinner` accepted any later direct event and could overwrite the
  winner. It now ignores winner records outside the armed face-off phase or after a winner exists.
- Commands and outcomes:
  - `npm run build`: passed (existing bundle/component style budget warnings only).
  - `npx playwright test --grep "face-off accepts"`: passed.
  - `npm run test:unit`: passed, 2 tests.
  - `npm run test:e2e`: passed, 4 browser tests.
  - `npm run test:evidence`: passed, 4 browser tests with screenshots, traces, and videos.
- Browser QA: Team B's configured key won first; Team A's later key was ignored; Reset Buzzers
  re-armed the face-off; Team A then won, and the board displayed its buzzer state. No asserted
  host or board console/page errors occurred.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-df421-nd-reset-re-arms-both-teams-chromium-evidence/`
- Next action: P0-04 Play/pass — exercise both winner choices and synchronized playing-team
  display.

## 2026-07-28 — P0-02 Question Flow

- Criterion: P0-02 Question flow.
- Files changed: `src/app/components/board/answer-board/answer-board.component.ts`,
  `e2e/complete-round.spec.ts`, and `PLAN.md`.
- Reproduction: unrevealed answer cards visually hid their backs, but every answer text and point
  value was still rendered into the board DOM. That unnecessarily exposed the hidden survey data
  to board-side inspection and assistive technology.
- Fix: the answer card's back content now renders only once its answer state is revealed.
- Commands and outcomes:
  - `npm run build`: passed (existing bundle/component style budget warnings only).
  - `npx playwright test --grep "queued question"`: passed.
  - `npm run test:unit`: passed, 2 tests.
  - `npm run test:e2e`: passed, 3 browser tests.
  - `npm run test:evidence`: passed, 3 browser tests with screenshots, traces, and videos.
- Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-1f46f-hidden-answers-on-the-board-chromium-evidence/`
  contains the hidden-answer checkpoint, trace, and two page videos.
- Visual review: at 1920×1080 the loaded-board checkpoint keeps the question, round total,
  scores, four numbered answer slots, and strikes inside the viewport. The checkpoint visibly
  contains no answer text or point values. Host-to-board queue/load and the question visibility
  toggle passed with no asserted console or page errors.
- Next action: P0-03 Face-off — make a focused simultaneous/late-buzzer test and verify reset.

## 2026-07-28 — P0-01 Setup

- Criterion: P0-01 Setup.
- Files changed: `src/app/components/host/team-setup/team-setup.component.ts`,
  `e2e/complete-round.spec.ts`, and `PLAN.md`.
- Reproduction: pressing Team B's buzzer key after Team A had already selected it produced the
  duplicate-key warning but left the rejected key visible in Team B's input. The displayed setup
  could therefore disagree with the key actually armed in game state.
- Fix: the team setup component now updates the displayed key only after the game state accepts
  it; rejected duplicate keys leave the prior accepted value visible.
- Browser QA inventory: configured two names and two distinct keys; attempted a duplicate;
  opened the board using the host control; confirmed connection and board name synchronization;
  imported `public/sample-questions.json`. Evidence also exercised question loading, face-off,
  play, reveal, three strikes, and score award from the existing complete-round flow.
- Commands and outcomes:
  - `npm run build`: passed (existing bundle/component style budget warnings only).
  - `npm run test:unit`: passed, 2 tests.
  - `npm run test:e2e`: passed, 2 browser tests.
  - `npm run test:evidence`: passed, 2 browser tests with screenshots, traces, and videos.
- Evidence:
  - setup screenshots, trace, and two page videos:
    `.artifacts/playwright/evidence/complete-round-synchronize-faf72-synchronized-with-the-board-chromium-evidence/`
  - gameplay screenshots, trace, and two page videos:
    `.artifacts/playwright/evidence/complete-round-synchronize-3f4bc--layout-or-runtime-failures-chromium-evidence/`
- Visual review: 1920×1080 connected setup and three-strike screenshots have no document
  scrolling or clipped required board content. Host setup is readable at 1440×900. No unexpected
  page or console errors were asserted in either test. The interactive `js_repl` session required
  by the requested browser skill is not available in this Codex session, so the project Playwright
  harness was used as the browser fallback.
- Next action: P0-02 question flow — explicitly verify queuing/loading and ensure hidden answers
  never appear on the board before a reveal.

## 2026-07-28 — Quality Harness Setup

- Criterion: quality harness prerequisite
- Added durable project instructions, measurable completion plan, repo-scoped iteration
  skill, Playwright configs, and a synchronized complete-round E2E test.
- Installed `@playwright/test`, Chromium, and the user-level `playwright-interactive` skill.
- Replaced the external Google Material Icons request with the local `material-icons`
  package so offline browser checks have no expected console errors.
- Updated the stale root unit test to assert the application router outlet.
- `python .../quick_validate.py .agents/skills/family-feud-iterate`: passed.
- `npm run build`: passed with existing bundle/component-style budget warnings.
- `npm run test:unit`: passed, 2 tests.
- `npm run test:e2e`: passed, 1 synchronized complete-round test.
- `npm run test:evidence`: passed with five named board checkpoints, two WebM page videos,
  and a Playwright trace.
- `npm run verify`: passed.
- Evidence root:
  `.artifacts/playwright/evidence/complete-round-synchronize-3f4bc--layout-or-runtime-failures-chromium-evidence/`
- Known quality debt:
  - initial production bundle is 813.50 kB against a 500 kB warning budget
  - three component style bundles exceed their 4 kB warning budgets
  - the 1440x900 host completion screenshot shows cramped/truncated control cards and
    needs P1-02 layout work
  - npm reports 41 dependency vulnerabilities; no broad `npm audit fix` was run
  - the existing Angular packages have a peer-version mismatch between 20.0.x and 20.3.x
- Next action: begin P0-01, expand the E2E flow to team setup and queueing, and preserve
  the passing baseline.
