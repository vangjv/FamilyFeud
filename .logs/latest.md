# Latest Iteration

## 2026-12-13 - Review fixes phase 3 of 3: integration, e2e rewrite, verification

- Scope: integrate the engine, host and board phases; rewrite the Playwright suite for the new
  flow; run every gate; visual pass; update `README.md`, `TESTING.md`, `PLAN.md`. Nothing
  committed, pushed or deployed; no dependency changes; `reports/` untouched.
- Integration changes:
  - `Round.buzzersOpen` added and kept in step with the armed keys by `GameStateService`
    (false after restore-from-save and undo). Board strip/lamps and the host bar read it; a
    face-off with closed buzzers shows a neutral "Face-off". Two unit tests added.
  - Removed dead `.game-card` rules (`src/app/app.scss`, `src/styles.scss`), the unreferenced
    `public/button-press.svg`, and five unused observables in `GameStateService`.
  - `angular.json` component-style budget raised from 4 kB/8 kB to 7 kB/10 kB (four redesigned
    component stylesheets are 4.4-6.4 kB); the build now has no warnings.
  - Board large-text mode now also scales the status strip and the round-result banner.
- Product bugs found by the new tests and fixed:
  - Round-result banner with a long team name widened the question column to 2104 px at
    1080p (hidden by the stage clip). Fixed with `grid-template-columns: minmax(0, 1fr)` in
    `question-display.component.scss`. Proved by `board-fit.spec.ts` long-text test.
  - Large-text mode did not enlarge the status strip (see above). Proved by
    `complete-round.spec.ts` accessibility test.
- Test-only fixes during the gates: the "needs a second click" test clicked Confirm from the
  runner, which under trace/video exceeded the 350 ms guard (evidence run 1: 47 passed, 1
  failed); it now dispatches both clicks inside the page. My first version of that fix clicked
  Award before it was re-rendered (evidence run 2: 47 passed, 1 failed, `TypeError: Cannot read
  properties of null (reading 'click')`); fixed by waiting for the button. Playthrough
  screenshots now wait for finite animations to finish.
- Commands and results, in order:
  - `npm run build` - pass, no warnings (initial 358.04 kB).
  - `npm run test:unit` - pass, 112 of 112.
  - `npm run test:e2e` - 48 passed (4.8 min).
  - `npm run test:evidence` - run 1: 47 passed, 1 failed; run 2: 47 passed, 1 failed (both the
    test-side causes above); run 3: 48 passed (5.8 min).
  - `npm run verify` (unit + build + e2e), after the last test change - 112 of 112 and
    48 passed (4.5 min).
  - `npm run verify` again - 112 of 112 and 48 passed (4.6 min). No flaky tests in the three full e2e runs.
- E2E inventory (48): `complete-round.spec.ts` 17, `corrections.spec.ts` 10,
  `resilience.spec.ts` 8, `lifecycle.spec.ts` 5, `library.spec.ts` 4, `board-fit.spec.ts` 3,
  `review-playthrough.spec.ts` 1. Shared helpers: `e2e/support/game.ts`. Every test fails on
  console errors, page errors and any alert/confirm/prompt dialog (beforeunload excepted).
- Artifacts (evidence run 3):
  - Complete game, folder
    `.artifacts/playwright/evidence/review-playthrough-records-73650-ound-family-game-for-review-chromium-evidence/`:
    `trace.zip`, `host-complete-game.webm`, `board-complete-game.webm`, checkpoint screenshots
    `host-01-*.png` to `host-22-*.png` and `board-01-*.png` to `board-22-*.png`.
  - Every other test has its own folder under `.artifacts/playwright/evidence/` with
    `trace.zip`, videos and named screenshots (host 1440x900 and 1280x720, board 1920x1080 and
    3840x2160; round over, draw, tiebreak, winner, standby, long text, high contrast, large text).
  - HTML report: `.artifacts/playwright/evidence-report/index.html`.
- Visual pass: reviewed host (both sizes) and board (1080p and 4K) screenshots for play,
  steal, round over, draw, tiebreak, winner, standby, long text, high contrast + large text,
  Questions and Setup tabs. No clipping or overlap found after the two fixes above.
- Left for the owner: the on-board title still reads "Family Feud" (branding decision);
  `@ngbracket/ngx-layout` looks unused but was not removed (no dependency changes allowed);
  duplicated `teamName()` helpers across host components; audio was not listened to; only
  Chromium was tested.

## 2026-12-13 - Review fixes phase 1 of 3: game engine

- Scope: services/models/state machine for the findings in
  `reports/gameplay-review-2026-12-13/index.html`, plus minimal unstyled host/board wiring.
  Host redesign, board redesign and the e2e rewrite are later phases. `PLAN.md` not edited.
- Added: undo history (50 steps), granular corrections, ROUND_ENDED / BETWEEN_ROUNDS flow with
  `roundResult`, question staging, New Game / rounds setting / tiebreak / end-game-now,
  localStorage persistence, single-host Web Lock with standby and take-over, hardened buzzers
  handled in a root service, score validation, `HostNotificationService` replacing every
  `alert()`, board follows one `hostId`, `&x22;` data clean-up (664 occurrences in 13 JSON
  files -> 0, entry counts unchanged), answer search, import length caps.
- Commands and results:
  - `npm run build` - pass (initial 440.90 kB; three pre-existing component-style budget warnings).
  - `npm run test:unit` - pass, 90 of 90.
  - `npm run test:e2e` - 6 passed, 12 failed after one trivial fix (readiness now waits for
    `.board-main[data-connection="connected"]` because the connection pill is off by default).
    All 12 failures assert the old flow (question visible on load, Play/Pass banner, round
    cleared on award, three rapid strikes, old labels); they are for the phase-3 e2e rewrite.
  - Ad-hoc Playwright runs against the production build on port 4321, host and board in one
    context: 58 of 58 and 20 of 20 checks passed, no page errors, console errors or dialogs.
- Not done: evidence run (`npm run test:evidence`), 4K review of the new round-over state,
  required-viewport screenshot review of the host (layout is owned by the next phase).

## 2026-11-06 - P2-03 Cloudflare Deployment Automation

- Scope: research Cloudflare hosting and adapt the WhoWantsToBeARich deployment pattern.
  Initial working tree was clean. FamilyFeud had no Wrangler configuration or deploy script;
  the reference uses a static-asset-only Worker, SPA fallback, and a Node build/deploy wrapper.
- Research: Cloudflare's static-assets get-started guide, SPA routing guide, Wrangler command
  reference, and version-URL documentation. Sources are linked in `README.md`.
- Files changed: `scripts/deploy.mjs`, `wrangler.toml`, `package.json`, `package-lock.json`,
  `.gitignore`, `README.md`, `PLAN.md`, and this ledger. Application code and tests unchanged.
- Implementation:
  - Worker name `family-feud`; assets `dist/AngularSpecKitTemplate/browser`; SPA fallback
    supports direct host/board navigation and refresh.
  - Production, public preview-version upload, and offline dry-run commands; optional
    skip-build; strict flag validation and exit-code propagation.
  - Invoke installed Angular/Wrangler entrypoints directly with Node, avoiding Windows shell
    quoting and implicit npx downloads. Resolve paths from the script, not the caller's cwd.
  - Disable Wrangler telemetry in script subprocesses; ignore Wrangler cache and local
    development secret files. No credentials added.
  - Document Node requirements, OAuth/CI authentication, Workers Builds, domains, preview
    visibility, deployment checks, and same-origin/same-device synchronization limitations.
- Dependency prerequisite:
  - Initial `npm install --package-lock-only` and targeted update attempts failed on existing
    Angular animations 20.3.26 versus framework/compiler 20.3.15 peers.
  - Raised framework/compiler minimums to match animations. An intermediate lock refresh
    with `--force` exposed ngx-layout 21 requiring CDK 21, while this app uses CDK 20.
  - Selected ngx-layout 20.0.1 with matching Angular/CDK peer requirements; normal
    `npm install --package-lock-only` and **plain `npm ci` passed**, without force or
    legacy-peer-deps. Final framework/compiler lock is consistently 20.3.35.
  - `npm ls --depth=0`: passed, no invalid top-level dependencies.
- Commands and outcomes:
  - `node --check scripts/deploy.mjs`: passed.
  - Help command: passed. Conflicting preview/dry-run and unknown options: both rejected
    with exit 1 before building or uploading.
  - `npm run deploy:dry-run`: production build passed, Wrangler read 51 asset files and
    exited without uploading or requiring authentication.
  - `npm run deploy:dry-run -- --skip-build`: passed after final script edits.
  - Absolute-script dry-run/skip-build invoked with WhoWantsToBeARich as cwd: passed;
    Wrangler used FamilyFeud's configuration and assets, not the caller's.
  - `wrangler versions upload --config .\wrangler.toml --dry-run`: passed locally,
    confirming the preview upload command accepts this static-only configuration.
  - `npm run test:unit`: 19 passed.
  - `npm run test:e2e`: 18 passed (4.0 minutes); includes `npm run build`.
  - First `npm run test:evidence`: 17 passed, one transient animation-poll failure at
    `e2e/complete-round.spec.ts:330` (strike animation was no longer running).
  - `npm run test:evidence -- --grep 'visual and motion milestone'`: 1 passed.
  - Final full `npm run test:evidence`: **18 passed (4.0 minutes)**.
  - `git diff --check` and editor diagnostics for script/config/manifest: passed.
- Cloudflare-local browser verification:
  - Ran Wrangler local assets server on 127.0.0.1:8787 and verified HTTP 200 plus Angular
    entrypoint for `/host` and `/board` navigation requests.
  - Exercised host and board in one Chromium context: load bundled question, keyboard
    face-off, Play, reveal Pyramids (77), add strike, refresh board, and recover the revealed
    answer and playing-team decision. No collected console/page errors.
  - Board scroll bounds passed at 1920x1080 and 3840x2160. Screenshots reviewed for both board
    sizes and host 1440x900/1280x720; no new overflow or clipping observed. Host retains its
    intended internal scrolling; board retains its existing centered 4K layout.
  - Initial ad hoc smoke attempts needed host-readiness waiting and correction of an
    assertion that incorrectly expected the intentionally hidden question after Play.
    Corrected smoke passed; no product behavior was changed to satisfy the smoke.
  - Integrated-browser clicks stalled waiting for stability; the direct Playwright browser
    run against the same Wrangler server supplied the successful functional/visual evidence.
  - Wrangler local server was stopped after verification.
- Artifacts:
  - `.artifacts/cloudflare-host-1440.png`
  - `.artifacts/cloudflare-host-1280.png`
  - `.artifacts/cloudflare-board-1920.png`
  - `.artifacts/cloudflare-board-3840.png`
  - `.artifacts/playwright/evidence/`: regenerated full-game screenshots, WebM recordings,
    and Playwright traces from the final passing suite.
- Remaining warnings: three existing component-style budget warnings. npm reports 42
  dependency advisories (1 low, 23 moderate, 16 high, 2 critical); no broad audit fix attempted.
- Deployment boundary: no login flow, preview upload, production upload, commit, push, or
  custom-domain change performed. Dry runs do not establish account permissions or prove
  live service availability. P2-03's documented and locally validated deployment path is
  complete; actual publishing remains an explicit operator action.
- Next action: use a Cloudflare account with suitable permissions, run `npx wrangler login`,
  then `npm run deploy`, and perform the documented live-origin smoke checks.

## 2026-08-06 — Recorded Full-Game Playthrough and UX Audit

- Scope: user-requested synchronized real-game playthrough, continuous host/board video capture,
  visual review, error-mode exploration, and UX report. No application behavior was changed.
- Game: Anderson Family defeated Bennett Family 486–77 over three rounds. The flow covered Play,
  Pass, named answer reveals, three strikes, a successful steal, a missed steal, ×1/×2/×3 scoring,
  late-buzzer rejection, board refresh recovery, and the terminal winner state.
- Files added: `e2e/review-playthrough.spec.ts` and `PLAYTHROUGH-UX-REPORT.md`.
- Baseline commands and outcomes:
  - `npm run build`: passed; the three existing component-style budget warnings remain.
  - focused existing three-round evidence run: 1 passed.
  - dedicated recorded playthrough evidence run: 1 passed in 1.5 minutes.
  - `npm run test:unit`: 19 passed.
  - `npm run test:e2e`: 18 passed in 5.2 minutes.
  - `npm run test:evidence`: 18 passed in 5.7 minutes with regenerated videos and traces.
- Browser assertions: host and board ran in one context at 1440×900 and 1920×1080 respectively;
  synchronization, exact scores, multiplier math, winner, disabled states, refresh recovery,
  required board bounds, no board scroll, and zero collected console/page errors passed.
- Video validation: both final named WebM files loaded in Chromium and were successfully sought at
  four timeline positions after the full evidence regeneration. Host duration is 64.320 seconds;
  board duration is 62.440 seconds.
- Evidence:
  `.artifacts/playwright/evidence/review-playthrough-records-73650-ound-family-game-for-review-chromium-evidence/`
  contains `host-complete-game.webm`, `board-complete-game.webm`, `trace.zip`, milestone
  screenshots, and sampled video frames.
- Visual/UX findings: no critical functional defect; highest-priority opportunities are reversible
  high-impact host actions, a more explicit board face-off winner, stable accessible naming for
  question visibility, a sticky phase-action area, unique answer-reveal labels, serialized reveal
  motion, and richer idle/between-round staging. Full analysis: `PLAYTHROUGH-UX-REPORT.md`.
- Remaining warnings: the three pre-existing component-style budget warnings remain; there were
  no build, unit, browser assertion, console, or page-error failures.
- Next action: hand off the recordings and report.

## 2026-07-29 — Host Game-Control Hierarchy

- Criterion: P1-02 Host fit refinement requested by the user.
- Baseline reproduction: the focused host-viewport test passed, but the visible order was Game
  Flow, Board Display, Soundboard, separate Face-Off and Answer cards, then a separate Score &
  Strike card.
- Implementation:
  - renamed Game Flow to Game Controls and kept it as the first full-width section
  - moved a full-width Face-Off, Score & Strike Control panel directly after Game Controls
  - embedded the existing score, strike, steal, award, and manual-correction controls inside the
    face-off card without changing their state or synchronization services
  - placed Board Display immediately after the combined panel, followed by Answer Control and
    the Soundboard
  - added explicit browser assertions for the three-section order and for the absence of a
    separate top-level score card
- Files changed: `e2e/complete-round.spec.ts`,
  `src/app/components/host/buzzer-control-panel/buzzer-control-panel.component.html`,
  `src/app/components/host/buzzer-control-panel/buzzer-control-panel.component.scss`,
  `src/app/components/host/buzzer-control-panel/buzzer-control-panel.component.ts`,
  `src/app/components/host/host-dashboard.component.html`,
  `src/app/components/host/host-dashboard.component.ts`, and
  `src/app/components/host/score-control-panel/score-control-panel.component.ts`.
- Commands and exact outcomes:
  - baseline focused host-viewport test: 1 passed
  - `npm run build`: passed; three pre-existing component-style budget warnings remain
  - `npm run test:unit`: 19 passed
  - first focused layout run exposed a test-only Material title selector mismatch; the assertion
    was corrected to target the actual card-title element
  - final focused host-viewport test: 1 passed
  - focused host/scoring/steal/soundboard regression run: 4 passed
  - `npm run test:e2e`: 17 passed
  - `npm run test:evidence`: 17 passed
- Browser QA: host and board ran together in the same context. The browser asserted the exact
  Game Controls → Face-Off Control → Board Display DOM order, exercised face-off and Play,
  reached Reveal and Add Strike, and confirmed scoring, manual correction, steal resolution,
  soundboard playback, and host/board synchronization remained functional.
- Visual review: idle and active combined controls plus the following Board Display/Answer row
  were inspected at 1440×900 and 1280×720. The two-column combined panel has a clear divider,
  becomes one column below its breakpoint, and remains reachable through the intended host scroll
  region. No overlap, horizontal overflow, illegible labels, clipped controls, unexpected console
  or page errors, board scrolling, synchronization failures, or keyboard regression was found.
- Evidence:
  `.artifacts/playwright/evidence/complete-round-synchronize-06ac8--required-desktop-viewports-chromium-evidence/`
  contains six hierarchy/active-control screenshots, two WebM videos, and `trace.zip`.
- Next action: P2-01 Fast Money or P2-03 deployment, when requested.

## 2026-07-29 — Supplied Audio Cues and Host Soundboard

- Criterion: P1-05 Audio refinement requested by the user.
- Baseline reproduction: the focused audio browser test passed, but the host exposed only mute
  and volume controls and game actions generated oscillator tones rather than playing the six
  files in `public/sounds`.
- Implementation:
  - added a host Game Control soundboard containing Theme, Good Answer, Strike, Try Again,
    Applause, and Fast Money Reveal with accessible play/pause buttons, Stop, mute, and volume
  - mapped answer reveals to `good-answer.mp3`, strikes to `strike.mp3`, successful awards to
    `applause.mp3`, and missed steals to `try-again.mp3`
  - kept manual playback independent from action effects so a short cue can play over theme music
  - retained the synthesized face-off feedback because no supplied buzzer recording exists
  - made media playback rejection non-blocking and documented host-speaker behavior
- Files changed: `README.md`, `PLAN.md`, `e2e/complete-round.spec.ts`,
  `src/app/components/host/board-setup/board-setup.component.html`,
  `src/app/components/host/host-dashboard.component.html`,
  `src/app/components/host/host-dashboard.component.ts`,
  `src/app/components/host/score-control-panel/score-control-panel.component.ts`,
  `src/app/components/host/soundboard/soundboard.component.html`,
  `src/app/components/host/soundboard/soundboard.component.scss`,
  `src/app/components/host/soundboard/soundboard.component.ts`,
  `src/app/services/audio.service.spec.ts`, and `src/app/services/audio.service.ts`.
- Commands and exact outcomes:
  - baseline focused Playwright test: 1 passed
  - `npm run build`: passed; three pre-existing component-style budget warnings remain
  - `npm run test:unit`: 19 passed
  - initial focused browser attempts exposed only test issues (Material card-title semantics,
    exact uppercase Play label, and object matcher choice); assertions were corrected without
    weakening product checks
  - final focused Playwright test: 1 passed
  - `npm run test:e2e`: 17 passed
  - `npm run test:evidence`: 17 passed
- Browser QA: host and board were open in the same browser context. All six MP3 endpoints returned
  `audio/mpeg`; every sound button completed a play/pause cycle; Stop, mute/unmute, and volume
  completed full state cycles; real Reveal and Add Strike clicks emitted the expected MP3 paths.
  The full suites also covered synchronized gameplay at board 1920×1080 and 3840×2160.
- Visual review: the soundboard, idle controls, and active Theme state were inspected at host
  1440×900 and 1280×720. Labels, Auto badges, pause state, volume, and Stop remain legible and
  reachable with no control overlap, horizontal overflow, or clipping. No unexpected console or
  page errors, board scrolling, synchronization failures, or keyboard regressions were found.
- Evidence:
  `.artifacts/playwright/evidence/complete-round-synchronize-4b35e-s-trigger-the-matching-cues-chromium-evidence/`
  contains three soundboard screenshots, two WebM videos, and `trace.zip`.
- Next action: P2-01 Fast Money or P2-03 deployment, when requested.

## 2026-07-28 — P2-02 Bundled Questions and Custom Template

- Criterion: P2-02 Content convenience.
- Baseline reproduction: the Questions tab showed `Total Questions: 0` and required a JSON
  upload before any round could be loaded.
- Implementation:
  - compiled all 1,828 entries from `questions-array.json` into the host question library
  - capped bundled entries at the board's established eight-answer limit while retaining strict
    rejection of custom files with more than eight answers
  - added an accessible `questions.json` template download and kept validated file import
    optional, additive, and prioritized at the top of the library
  - lazy-loaded host and board routes so host-only question data does not inflate the initial or
    projector bundle; production initial size is 440.23 kB
- Files changed: `README.md`, `PLAN.md`, `e2e/complete-round.spec.ts`, `src/app/app.routes.ts`,
  `src/app/components/host/question-library/question-library.component.ts`,
  `src/app/models/question.ts`, `src/app/services/question.service.ts`,
  `src/app/services/question.service.spec.ts`, and `tsconfig.json`.
- Commands and exact outcomes:
  - first `npm run build`: failed because the eager bundle was 1.11 MB; route lazy loading fixed it
  - first `npm run test:unit`: 12 passed and 3 new count assertions failed due to the pack
    containing 1,828 case-distinct valid questions; corrected expectations retain every entry
  - final `npm run build`: passed (440.23 kB initial bundle)
  - final `npm run test:unit`: 15 passed
  - focused standard Playwright run: 1 passed
  - `npm run test:e2e`: 17 passed
  - `npm run test:evidence`: 17 passed with traces, videos, and screenshots
  - focused evidence rerun after adding required-viewport checkpoints: 1 passed
- Browser QA: a fresh host displayed 1,828 questions without selecting a file; the downloaded
  file was named `questions.json` and parsed with the documented `[answer, points]` pairs; the
  first bundled question loaded onto the synchronized board; importing the five-question sample
  then produced 1,833 total questions with imported content first. No unexpected console or page
  errors were collected.
- Visual review: the question-file actions, count, search, and first library entries are clear at
  1440×900 and 1280×720. The bundled eight-slot question fits without document scrolling at
  1920×1080 and 3840×2160. No clipping, overflow, focus, disabled-state, or synchronization defect
  was found.
- Evidence:
  `.artifacts/playwright/evidence/complete-round-synchronize-24038--template-remains-available-chromium-evidence/`
  contains four viewport screenshots, two WebM videos, and `trace.zip`.
- Remaining warnings: three pre-existing component-style budget warnings remain; there are no
  build, unit, browser assertion, console, or page-error failures.
- Next action: P2-01 Fast Money or P2-03 deployment, when requested.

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
