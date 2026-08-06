# Family Feud Game

Angular 20 dual-window game:

- `/host` is the interactive host console and source of truth.
- `/board` is the synchronized, read-only projector display.
- Preserve the BroadcastChannel synchronization architecture.
- Treat existing user changes and untracked assets as owned by the user.

## Product Outcome

Build a complete survey-game experience with setup, question selection, face-off,
play/pass, answer reveals, round totals, strikes, steals, scoring, multiple rounds, a
clear game conclusion, and reliable host/board synchronization.

Use an original television quiz-show visual direction: deep blue, gold, luminous panels,
strong typography, theatrical lighting, and restrained motion. Do not copy third-party
logos, theme music, exact sets, or branded visual assets.

## Required Iteration Loop

For every meaningful change:

1. Read `PLAN.md` and select the highest-priority unchecked acceptance criterion.
2. Inspect the working tree and reproduce the current behavior before editing.
3. Implement the smallest complete vertical slice.
4. Run the build and the smallest relevant automated tests.
5. Test the real flow through `/host` and `/board` in the same browser context.
6. Inspect screenshots at every applicable viewport.
7. Check console errors, clipping, overflow, synchronization, focus, disabled states,
   and keyboard operation.
8. Fix discovered problems and repeat verification.
9. Record commands, results, and artifact paths in `.logs/latest.md`.

Do not claim completion from compilation, DOM inspection, or a single screenshot.
Screenshots are visual review inputs; assertions determine functional pass/fail; video
and traces are supporting evidence.

## Verification Gates

Run:

- `npm run build`
- `npm run test:unit`
- `npm run test:e2e`
- `npm run test:evidence` for milestone and completion evidence

Required browser coverage:

- Board: 1920x1080 and 3840x2160
- Host: 1440x900 and 1280x720
- Open host and board together for synchronization tests.
- Allow no unexpected console or page errors.
- Allow no board scrolling during normal gameplay.
- Fit the question, all answer slots, scores, round total, and strikes at 1080p.

For every completed milestone, retain checkpoint screenshots. For completion, retain a
Playwright trace and a video of one successful complete game flow.

## Completion Condition

Continue iterating until all P0 and P1 criteria in `PLAN.md` pass twice from a clean game
state. Stop early only for a concrete blocker requiring user input or new authority.
Report the blocker with reproduction steps and evidence.

Do not deploy, publish, commit, push, discard user work, or add production dependencies
unless the user explicitly requests it.
