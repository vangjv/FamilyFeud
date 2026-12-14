# Family Feud Completion Plan

This file is the source of truth for autonomous iteration. Check a criterion only after
its automated checks and required visual review pass. Add the evidence path beside the
criterion when checking it.

## Definition of Done

The project is complete when:

- every P0 and P1 criterion below is checked
- `npm run verify` passes twice from clean browser state
- the host/board game flow passes at every required viewport
- the completion evidence run contains screenshots, trace data, and an uninterrupted video
- `.logs/latest.md` records the final commands, results, and artifact paths

## P0 — Playable Core

- [x] **P0-01 Setup:** Host can set two team names and distinct buzzer keys, import a valid
  question file, and open a connected board. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-faf72-synchronized-with-the-board-chromium-evidence/`
- [x] **P0-02 Question flow:** Host can browse or queue questions and load the next question
  without leaking hidden answers to the board. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-1f46f-hidden-answers-on-the-board-chromium-evidence/`
- [x] **P0-03 Face-off:** Starting a face-off arms the configured keys, the first valid press
  wins, later presses are ignored, and reset works. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-df421-nd-reset-re-arms-both-teams-chromium-evidence/`
- [x] **P0-04 Play/pass:** The winning team can choose play or pass and both screens show the
  correct playing team and decision. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-1a878-ying-team-on-host-and-board-chromium-evidence/`
- [x] **P0-05 Round play:** Answers reveal once, in score order, update the round total, and
  animate without exposing hidden answers. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-a029d-totals-them-on-both-screens-chromium-evidence/`
- [x] **P0-06 Strikes and steal:** Strikes stop at three, the opposing team gets an explicit
  steal opportunity, and the host can resolve it without ambiguous scoring. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-6fd0f-ards-only-the-resolved-team-chromium-evidence/`
- [x] **P0-07 Scoring:** Round points are awarded exactly once to the selected team and manual
  score correction stays synchronized. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-c86f0-es-manual-score-corrections-chromium-evidence/`
- [x] **P0-08 Multi-round game:** The host can run consecutive rounds with clear multipliers or
  round rules and reach an unambiguous winner/game-over state. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-24cb9--with-a-synchronized-winner-chromium-evidence/`
- [x] **P0-09 Synchronization:** Host and board stay synchronized through every state change;
  board refresh/reopen restores current state; host loss is clearly reported. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-59555-d-clearly-reports-host-loss-chromium-evidence/`
- [x] **P0-10 Clean execution:** A complete game produces no unexpected console/page errors,
  broken controls, or unrecoverable states. Evidence: `.artifacts/playwright/evidence/review-playthrough-records-73650-ound-family-game-for-review-chromium-evidence/`

## P1 — Presentation and Usability

- [x] **P1-01 Projector fit:** The board has no document scrolling or clipped required content
  at 1920x1080 and 3840x2160. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-2b52c-lay-regions-at-1080p-and-4K-chromium-evidence/`
- [x] **P1-02 Host fit:** Primary controls remain reachable and understandable at 1440x900 and
  1280x720. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-b97cd--required-desktop-viewports-chromium-evidence/`
- [x] **P1-03 Visual system:** Board uses a cohesive original deep-blue/gold theatrical
  quiz-show language with legible hierarchy, contrast, spacing, and consistent components. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-072f8-palette-and-finite-feedback-chromium-evidence/`
- [x] **P1-04 Motion:** Buzzer, reveal, strike, scoring, and round transitions are purposeful,
  readable, and not disorienting. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-072f8-palette-and-finite-feedback-chromium-evidence/`
- [x] **P1-05 Audio:** Original or properly licensed sounds have working mute/volume behavior,
  sensible timing, and no autoplay failure that blocks gameplay. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-4b35e-s-trigger-the-matching-cues-chromium-evidence/`
- [x] **P1-06 Accessibility:** Keyboard focus is visible, host controls have usable accessible
  names, color is not the only signal, and high-contrast/large-text modes remain functional. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-55d94-ibility-modes-remain-usable-chromium-evidence/`
- [x] **P1-07 Recovery:** Accidental popup closure, board refresh, and host navigation warning
  behave predictably during an active round. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-8b3a5-fore-active-game-navigation-chromium-evidence/`
- [x] **P1-08 Visual regression:** Approved milestone states have stable screenshot baselines
  or explicit visual assertions. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-072f8-palette-and-finite-feedback-chromium-evidence/`

## P2 — Optional Polish

- [ ] **P2-01 Fast Money:** Add a separate timed bonus round with clear host controls and board
  presentation.
- [x] **P2-02 Content convenience:** Provide a curated built-in starter pack and smoother game
  setup without weakening import validation. Evidence: `.artifacts/playwright/evidence/complete-round-synchronize-24038--template-remains-available-chromium-evidence/`
- [x] **P2-03 Deployment:** Add a documented production/deployment path after local completion.
  Evidence: `.logs/latest.md` (2026-11-06), `.artifacts/cloudflare-*.png`, and
  `.artifacts/playwright/evidence/`. Build, production/preview dry runs, local Wrangler
  gameplay, and regression gates pass; no live deployment was requested or performed.

## Correction and Resilience

Added 2026-12-13 from `reports/gameplay-review-2026-12-13/`. Each criterion is proved by the
named Playwright test (`e2e/<file>` › test title); all passed in the evidence run and in two
clean `npm run test:e2e` runs. Screenshots are under `.artifacts/playwright/evidence/`.

- [x] **CR-01 Undo:** One Undo steps back a reveal, a strike, the third strike and its steal,
  an award, and a buzz. `corrections.spec.ts` › "undoes a reveal, a strike, the third strike
  and its steal, and an award"; "undoing a buzz returns to a closed face-off that the host
  re-opens"
- [x] **CR-02 Granular corrections:** Hide answer, remove strike, switch playing team, give
  control; discarding a question asks first and does not use up the round.
  `corrections.spec.ts` › "hide answer, remove strike, switch playing team and give control fix
  a live round"; "discarding a question asks first and does not consume the round"
- [x] **CR-03 Steal outcomes:** Steal with an answer, missed steal, and steal without an answer
  score the right team once. `corrections.spec.ts` › "steal with an answer, a missed steal and
  a steal without an answer score correctly"
- [x] **CR-04 Round over:** A scored round stays on both screens with the result; remaining
  answers can be revealed without scoring, singly or all at once.
  `corrections.spec.ts` › "a scored round stays up: non-scoring reveals, reveal all, then an
  explicit next step"
- [x] **CR-05 Guards:** Final round with hidden answers and an empty-bank award need a second,
  non-immediate click; a double-click on Add Strike adds one strike.
  `corrections.spec.ts` › "ending the final round with hidden answers, or awarding an empty
  bank, needs a second click"; "a double-click on Add Strike adds exactly one strike"
- [x] **CR-06 Shortcuts:** 1-8 reveal, S/X strike, Z undo; off while typing; a buzzer key
  always buzzes instead. `corrections.spec.ts` › "keyboard shortcuts reveal, strike and undo —
  but not while typing, and never on a buzzer key"
- [x] **CR-07 Host reload:** A host reload mid-round restores the game and the board never
  blanks (sampled through the reload); buzzers come back closed on both screens.
  `resilience.spec.ts` › "a host reload mid-round restores the game and the board never
  blanks"; "reloading the host during an open face-off closes the buzzers on both screens"
- [x] **CR-08 Single host:** A second `/host` tab stands by without touching the board and can
  take over. `resilience.spec.ts` › "a second host tab stands by without touching the board,
  and can take over the same game"
- [x] **CR-09 Buzzer hardening:** Typing in name, search and score fields does not buzz and
  keeps the text; a held key cannot re-win after reset; a buzz counts on the Questions tab;
  unusable keys are rejected. `resilience.spec.ts` › the four "buzzers" tests
- [x] **CR-10 Score override:** Empty, decimal, negative and huge values are rejected and the
  board never shows a blank score. `resilience.spec.ts` › "rejects empty, decimal, negative
  and huge values, and the board never shows a blank score"
- [x] **CR-11 Game length and endings:** Rounds setting, sudden-death tiebreak after a draw,
  New Game (same or new teams), End game now, Reset everything. `lifecycle.spec.ts` (5 tests)
- [x] **CR-12 Library:** Used/queued/on-board markers, queue reorder, search by answer,
  category filter, import with inline rejection of a 161-character question, a 41-character
  answer and nine answers, and real quotation marks for the former `&x22;` questions.
  `library.spec.ts` (4 tests)
- [x] **CR-13 Measured board fit:** A 160-character question, 40-character answers and
  50-character team names stay inside their panels and the viewport at 1920x1080 and
  3840x2160 in every phase; revealed tiles do not re-animate; hidden answers are absent from
  the board DOM. `board-fit.spec.ts` (3 tests)
- [x] **CR-14 Buzzer state on the board:** The board and host show "buzzers open" only while
  the keys are armed. Unit: `game-state.service.spec.ts` › "keeps round.buzzersOpen in step
  with the armed state through every transition"; e2e: `resilience.spec.ts` › "reloading the
  host during an open face-off closes the buzzers on both screens"

## Required Evidence States

Capture the board at connected setup, question loaded, face-off armed, face-off winner,
play/pass decision, partially revealed board, three strikes/steal, awarded round, next
round, and game winner. Capture the host at setup, active round, steal/scoring, and game
completion. Record one uninterrupted completion video showing the full workflow.

## Iteration Ledger

| Date | Criterion | Result | Evidence | Next action |
| --- | --- | --- | --- | --- |
| 2026-07-28 | Quality harness | Build, unit, E2E, and evidence runs pass | `.artifacts/playwright/evidence/` | Begin P0-01 and expand coverage without weakening the baseline |
| 2026-07-28 | P0-01 Setup | Passed twice from fresh browser contexts; duplicate-key display now remains aligned with accepted state | `.artifacts/playwright/evidence/complete-round-synchronize-faf72-synchronized-with-the-board-chromium-evidence/` | P0-02 question flow |
| 2026-07-28 | P0-02 Question flow | Passed twice from fresh browser contexts; unrevealed answer text and points are no longer rendered on the board | `.artifacts/playwright/evidence/complete-round-synchronize-1f46f-hidden-answers-on-the-board-chromium-evidence/` | P0-03 face-off |
| 2026-07-28 | P0-03 Face-off | Passed twice from fresh browser contexts; state service preserves the first winner even if an input event is duplicated | `.artifacts/playwright/evidence/complete-round-synchronize-df421-nd-reset-re-arms-both-teams-chromium-evidence/` | P0-04 play/pass |
| 2026-07-28 | P0-04 Play/pass | Passed twice from fresh browser contexts; host and board show the selected decision and correct playing team | `.artifacts/playwright/evidence/complete-round-synchronize-1a878-ying-team-on-host-and-board-chromium-evidence/` | P0-05 round play |
| 2026-07-28 | P0-05 Round play | Passed twice from fresh browser contexts; answer controls are gated to play and ranked reveals total correctly | `.artifacts/playwright/evidence/complete-round-synchronize-a029d-totals-them-on-both-screens-chromium-evidence/` | P0-06 strikes and steal |
| 2026-07-28 | P0-06 Strikes and steal | Passed twice from fresh browser contexts; third strike enters explicit steal state with unambiguous host resolution | `.artifacts/playwright/evidence/complete-round-synchronize-6fd0f-ards-only-the-resolved-team-chromium-evidence/` | P0-07 scoring |
| 2026-07-28 | P0-07 Scoring | Passed twice from fresh browser contexts; scoring actions are phase/team-gated and manual corrections synchronize | `.artifacts/playwright/evidence/complete-round-synchronize-c86f0-es-manual-score-corrections-chromium-evidence/` | P0-08 multi-round game |
| 2026-07-28 | P0-08 Multi-round game | Passed twice from fresh browser contexts; clear ×1/×2/×3 rounds lead to a synchronized game winner | `.artifacts/playwright/evidence/complete-round-synchronize-24cb9--with-a-synchronized-winner-chromium-evidence/` | P0-09 synchronization |
| 2026-07-28 | P0-09 Synchronization | Passed twice from fresh browser contexts; refresh recovers the current board state and host loss is plainly reported | `.artifacts/playwright/evidence/complete-round-synchronize-59555-d-clearly-reports-host-loss-chromium-evidence/` | P0-10 clean execution |
| 2026-07-28 | P0-10 Clean execution | Passed twice in the complete suite; full three-round game and all synchronized paths had no asserted runtime errors | `.artifacts/playwright/evidence/complete-round-synchronize-24cb9--with-a-synchronized-winner-chromium-evidence/` | P1-01 projector fit |
| 2026-07-28 | P1-01 Projector fit | Passed twice; bounds and document scroll checks cover 1920×1080 and 3840×2160 gameplay | `.artifacts/playwright/evidence/complete-round-synchronize-2b52c-lay-regions-at-1080p-and-4K-chromium-evidence/` | P1-02 host fit |
| 2026-07-28 | P1-02 Host fit | Passed twice; primary active-round controls remain reachable through the intended host scroll area with visible focus | `.artifacts/playwright/evidence/complete-round-synchronize-06ac8--required-desktop-viewports-chromium-evidence/` | P1-03 visual system |
| 2026-07-28 | P1-05 Audio | Passed twice; original synthesized cues have mute/volume controls and never block game input | `.artifacts/playwright/evidence/complete-round-synchronize-77847--cues-without-blocking-play-chromium-evidence/` | P1-03 visual system |
| 2026-07-28 | P1-06 Accessibility | Passed twice; named switches, keyboard focus, high-contrast, and large-text modes work on host/board | `.artifacts/playwright/evidence/complete-round-synchronize-55d94-ibility-modes-remain-usable-chromium-evidence/` | P1-03 visual system |
| 2026-07-28 | P1-07 Recovery | Passed twice; popup reopening recovers active state and host emits active-game beforeunload warning | `.artifacts/playwright/evidence/complete-round-synchronize-8b3a5-fore-active-game-navigation-chromium-evidence/` | P1-03 visual system |
| 2026-07-28 | P1-03/P1-04/P1-08 Visual quality | Passed focused standard and evidence runs; explicit palette, geometry, milestone, and finite-motion assertions passed after removing delta/full-state races | `.artifacts/playwright/evidence/complete-round-synchronize-072f8-palette-and-finite-feedback-chromium-evidence/` | Run full clean verification twice |
| 2026-07-28 | Completion verification | Full build/unit/E2E/evidence cycle passed, then `npm run verify` passed twice from clean browser contexts (10 unit + 16 E2E each) | `.artifacts/playwright/evidence/` | Complete |
| 2026-07-28 | Post-review regression fixes | Queue loading, strike gating, game-over winner correction, multiplied scoring labels, upcoming-round labels, and audio-resume rejection handling were fixed; focused checks, full evidence, and two clean verification passes succeeded | `.artifacts/playwright/evidence/` | Complete |
| 2026-07-28 | P2-02 Content convenience | All 1,828 bundled questions load without a file; template download and additive validated custom imports pass synchronized host/board QA | `.artifacts/playwright/evidence/complete-round-synchronize-24038--template-remains-available-chromium-evidence/` | P2-01 Fast Money or P2-03 deployment |
| 2026-07-29 | P1-05 Supplied audio and soundboard | All six supplied MP3s have manual play/pause controls; reveal, strike, award, and missed-steal actions trigger matching cues; full browser suites passed twice | `.artifacts/playwright/evidence/complete-round-synchronize-4b35e-s-trigger-the-matching-cues-chromium-evidence/` | P2-01 Fast Money or P2-03 deployment |
| 2026-07-29 | P1-02 Host control hierarchy | Game Controls, combined Face-Off/Score/Strike controls, and Board Display now follow the requested order and remain reachable at both host viewports; full suites passed twice | `.artifacts/playwright/evidence/complete-round-synchronize-06ac8--required-desktop-viewports-chromium-evidence/` | P2-01 Fast Money or P2-03 deployment |
| 2026-11-06 | P2-03 Deployment automation | Added reference-pattern Cloudflare Workers SPA configuration and production/preview/dry-run commands; clean install, production build, unit/E2E/evidence gates, local Wrangler gameplay, and four viewport captures pass. Nothing uploaded. | `.logs/latest.md`, `.artifacts/cloudflare-*.png`, `.artifacts/playwright/evidence/` | Authenticate and explicitly run production deployment when ready |
| 2026-12-13 | Review fixes: engine, host/board redesign, e2e rewrite | Build, 112 unit, 48 E2E and the evidence run pass; build + unit + E2E passed a second time from clean browser state. Evidence folder names for P0-10 and P1-02 updated to the current tests | `.logs/latest.md`, `.artifacts/playwright/evidence/review-playthrough-records-73650-ound-family-game-for-review-chromium-evidence/` | Owner decisions listed in `.logs/latest.md` |
