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

- [ ] **P0-01 Setup:** Host can set two team names and distinct buzzer keys, import a valid
  question file, and open a connected board.
- [ ] **P0-02 Question flow:** Host can browse or queue questions and load the next question
  without leaking hidden answers to the board.
- [ ] **P0-03 Face-off:** Starting a face-off arms the configured keys, the first valid press
  wins, later presses are ignored, and reset works.
- [ ] **P0-04 Play/pass:** The winning team can choose play or pass and both screens show the
  correct playing team and decision.
- [ ] **P0-05 Round play:** Answers reveal once, in score order, update the round total, and
  animate without exposing hidden answers.
- [ ] **P0-06 Strikes and steal:** Strikes stop at three, the opposing team gets an explicit
  steal opportunity, and the host can resolve it without ambiguous scoring.
- [ ] **P0-07 Scoring:** Round points are awarded exactly once to the selected team and manual
  score correction stays synchronized.
- [ ] **P0-08 Multi-round game:** The host can run consecutive rounds with clear multipliers or
  round rules and reach an unambiguous winner/game-over state.
- [ ] **P0-09 Synchronization:** Host and board stay synchronized through every state change;
  board refresh/reopen restores current state; host loss is clearly reported.
- [ ] **P0-10 Clean execution:** A complete game produces no unexpected console/page errors,
  broken controls, or unrecoverable states.

## P1 — Presentation and Usability

- [ ] **P1-01 Projector fit:** The board has no document scrolling or clipped required content
  at 1920x1080 and 3840x2160.
- [ ] **P1-02 Host fit:** Primary controls remain reachable and understandable at 1440x900 and
  1280x720.
- [ ] **P1-03 Visual system:** Board uses a cohesive original deep-blue/gold theatrical
  quiz-show language with legible hierarchy, contrast, spacing, and consistent components.
- [ ] **P1-04 Motion:** Buzzer, reveal, strike, scoring, and round transitions are purposeful,
  readable, and not disorienting.
- [ ] **P1-05 Audio:** Original or properly licensed sounds have working mute/volume behavior,
  sensible timing, and no autoplay failure that blocks gameplay.
- [ ] **P1-06 Accessibility:** Keyboard focus is visible, host controls have usable accessible
  names, color is not the only signal, and high-contrast/large-text modes remain functional.
- [ ] **P1-07 Recovery:** Accidental popup closure, board refresh, and host navigation warning
  behave predictably during an active round.
- [ ] **P1-08 Visual regression:** Approved milestone states have stable screenshot baselines
  or explicit visual assertions.

## P2 — Optional Polish

- [ ] **P2-01 Fast Money:** Add a separate timed bonus round with clear host controls and board
  presentation.
- [ ] **P2-02 Content convenience:** Provide a curated built-in starter pack and smoother game
  setup without weakening import validation.
- [ ] **P2-03 Deployment:** Add a documented production/deployment path after local completion.

## Required Evidence States

Capture the board at connected setup, question loaded, face-off armed, face-off winner,
play/pass decision, partially revealed board, three strikes/steal, awarded round, next
round, and game winner. Capture the host at setup, active round, steal/scoring, and game
completion. Record one uninterrupted completion video showing the full workflow.

## Iteration Ledger

| Date | Criterion | Result | Evidence | Next action |
| --- | --- | --- | --- | --- |
| 2026-07-28 | Quality harness | Build, unit, E2E, and evidence runs pass | `.artifacts/playwright/evidence/` | Begin P0-01 and expand coverage without weakening the baseline |
